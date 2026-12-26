import type { TestCase, TestResult, ToolResult } from './types';

const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
const PYODIDE_SCRIPT_URL = `${PYODIDE_INDEX_URL}pyodide.js`;

interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
  globals: {
    set: (name: string, value: unknown) => void;
    delete: (name: string) => void;
  };
}

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInstance>;
  }
}

let pyodidePromise: Promise<PyodideInstance> | null = null;

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (window.loadPyodide) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Failed to load script: ${src}`)), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load Pyodide runtime from ${src}`));
    document.head.appendChild(script);
  });
}

export async function getPyodide(): Promise<PyodideInstance> {
  if (!pyodidePromise) {
    pyodidePromise = (async () => {
      if (!window.loadPyodide) {
        await loadScript(PYODIDE_SCRIPT_URL);
      }
      if (!window.loadPyodide) {
        throw new Error('Pyodide loader did not initialize properly.');
      }
      return window.loadPyodide({ indexURL: PYODIDE_INDEX_URL });
    })().catch((err: unknown) => {
      pyodidePromise = null;
      throw err;
    });
  }
  return pyodidePromise;
}

interface RawTracePayload {
  stdout: string;
  stderr: string;
  traceLines: string[];
  error?: string;
}

const TRACE_HARNESS_PY = `
import io
import json
import sys
import time
import types
import contextlib

def _pob_safe_repr(val, max_len=120):
    try:
        r = repr(val)
    except Exception as exc:
        r = f"<unrepr:{type(exc).__name__}>"
    if len(r) > max_len:
        return r[:max_len - 3] + "..."
    return r

def _pob_run_trace(user_code, max_steps=40, max_events=2000, max_seconds=3.0):
    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()
    trace_lines = []
    event_count = 0
    started = time.monotonic()
    error_msg = None
    filename = "<review>"

    def tracer(frame, event, arg):
        nonlocal event_count
        if frame.f_code.co_filename != filename:
            return None
        if event not in ("line", "return"):
            return tracer
        event_count += 1
        if event_count > max_events:
            raise TimeoutError(f"Execution exceeded {max_events} steps (possible infinite loop).")
        if (time.monotonic() - started) > max_seconds:
            raise TimeoutError(f"Execution timed out after {max_seconds:.1f}s.")
        if len(trace_lines) < max_steps:
            snapshot = {}
            for k, v in frame.f_locals.items():
                if k.startswith("__") or isinstance(v, (types.ModuleType, types.FunctionType)):
                    continue
                snapshot[k] = _pob_safe_repr(v)
            locals_str = ", ".join(f"{k}={v}" for k, v in list(snapshot.items())[:8])
            if event == "return":
                ret_str = _pob_safe_repr(arg)
                trace_lines.append(f"L{frame.f_lineno} [return {ret_str}]" + (f" | {locals_str}" if locals_str else ""))
            else:
                trace_lines.append(f"L{frame.f_lineno} [line]" + (f" | {locals_str}" if locals_str else ""))
        return tracer

    namespace = {"__name__": "__main__"}
    try:
        compiled = compile(user_code, filename, "exec")
        with contextlib.redirect_stdout(stdout_buf), contextlib.redirect_stderr(stderr_buf):
            sys.settrace(tracer)
            try:
                exec(compiled, namespace)
            finally:
                sys.settrace(None)
    except Exception as exc:
        error_msg = f"{type(exc).__name__}: {exc}"

    return json.dumps({
        "stdout": stdout_buf.getvalue(),
        "stderr": stderr_buf.getvalue(),
        "traceLines": trace_lines,
        "error": error_msg,
    })

_pob_run_trace(_pob_user_code)
`;

const TEST_HARNESS_PY = `
import ast
import io
import json
import contextlib

def _pob_normalize_result(raw, test_id, test_name):
    if isinstance(raw, dict):
        passed = bool(raw.get("passed", False))
        expected = str(raw.get("expected", "True"))
        actual = str(raw.get("actual", str(passed)))
        err = raw.get("error")
        out = {
            "id": test_id,
            "name": test_name,
            "passed": passed,
            "expected": expected,
            "actual": actual,
        }
        if err is not None and str(err) != "":
            out["error"] = str(err)
        return out
    passed = bool(raw)
    return {
        "id": test_id,
        "name": test_name,
        "passed": passed,
        "expected": "True",
        "actual": str(raw),
    }

def _pob_run_tests(patched_code, tests_json):
    tests = json.loads(tests_json)
    results = []

    for tc in tests:
        test_id = str(tc.get("id", ""))
        test_name = str(tc.get("name", test_id))
        test_code = str(tc.get("code", ""))
        stdout_buf = io.StringIO()
        stderr_buf = io.StringIO()

        try:
            namespace = {"__name__": "__main__"}
            with contextlib.redirect_stdout(stdout_buf), contextlib.redirect_stderr(stderr_buf):
                exec(compile(patched_code, "<patched>", "exec"), namespace)
                tree = ast.parse(test_code, filename="<test>", mode="exec")
                raw_result = None

                if tree.body and isinstance(tree.body[-1], ast.Expr):
                    last_expr = tree.body.pop()
                    if tree.body:
                        exec(compile(tree, "<test>", "exec"), namespace)
                    raw_result = eval(compile(ast.Expression(last_expr.value), "<test>", "eval"), namespace)
                else:
                    exec(compile(tree, "<test>", "exec"), namespace)
                    if "result" in namespace:
                        raw_result = namespace["result"]
                    elif callable(namespace.get("run_test")):
                        raw_result = namespace["run_test"]()
                    else:
                        raw_result = {"passed": True, "expected": "No assertion error", "actual": "Passed"}

            results.append(_pob_normalize_result(raw_result, test_id, test_name))
        except AssertionError as exc:
            results.append({
                "id": test_id,
                "name": test_name,
                "passed": False,
                "expected": "Assertion passes",
                "actual": f"AssertionError: {exc}" if str(exc) else "Assertion failed",
                "error": f"AssertionError: {exc}" if str(exc) else "Assertion failed",
            })
        except Exception as exc:
            results.append({
                "id": test_id,
                "name": test_name,
                "passed": False,
                "expected": "No runtime error",
                "actual": f"{type(exc).__name__}: {exc}",
                "error": f"{type(exc).__name__}: {exc}",
            })

    return json.dumps(results)

_pob_run_tests(_pob_patched_code, _pob_tests_json)
`;

export async function runPythonTrace(code: string, toolRequestId = 'manual-trace'): Promise<ToolResult> {
  const startedAt = performance.now();
  try {
    const pyodide = await getPyodide();
    pyodide.globals.set('_pob_user_code', code);
    try {
      const rawJson = await pyodide.runPythonAsync(TRACE_HARNESS_PY);
      const parsed = JSON.parse(String(rawJson)) as RawTracePayload;
      const durationMs = Math.round(performance.now() - startedAt);
      return {
        toolRequestId,
        tool: 'run_trace',
        stdout: parsed.stdout ?? '',
        stderr: parsed.stderr || undefined,
        traceLines: parsed.traceLines ?? [],
        error: parsed.error || undefined,
        durationMs,
        executedAt: new Date().toISOString(),
      };
    } finally {
      pyodide.globals.delete('_pob_user_code');
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      toolRequestId,
      tool: 'run_trace',
      stdout: '',
      stderr: message,
      traceLines: [],
      error: message,
      durationMs: Math.round(performance.now() - startedAt),
      executedAt: new Date().toISOString(),
    };
  }
}

export async function runPythonTests(patchedCode: string, testCases: TestCase[]): Promise<TestResult[]> {
  if (testCases.length === 0) {
    return [];
  }
  try {
    const pyodide = await getPyodide();
    pyodide.globals.set('_pob_patched_code', patchedCode);
    pyodide.globals.set('_pob_tests_json', JSON.stringify(testCases));
    try {
      const rawJson = await pyodide.runPythonAsync(TEST_HARNESS_PY);
      return JSON.parse(String(rawJson)) as TestResult[];
    } finally {
      pyodide.globals.delete('_pob_patched_code');
      pyodide.globals.delete('_pob_tests_json');
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return testCases.map((tc) => ({
      id: tc.id,
      name: tc.name,
      passed: false,
      expected: 'Pyodide execution succeeds',
      actual: message,
      error: message,
    }));
  }
}
