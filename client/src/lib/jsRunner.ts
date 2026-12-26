import type { TestCase, TestResult, ToolResult } from './types';

const WORKER_TIMEOUT_MS = 2000;

interface TraceWorkerResponse {
  kind: 'trace';
  stdout: string;
  stderr: string;
  traceLines: string[];
  error?: string;
}

interface TestsWorkerResponse {
  kind: 'tests';
  results: TestResult[];
}

type WorkerResponse = TraceWorkerResponse | TestsWorkerResponse;

const WORKER_SOURCE = `
"use strict";

function safeFormat(value) {
  if (typeof value === "string") return value;
  if (value === undefined) return "undefined";
  if (value === null) return "null";
  if (typeof value === "function") return "[Function " + (value.name || "anonymous") + "]";
  try {
    return JSON.stringify(value);
  } catch (_e) {
    return String(value);
  }
}

function makeConsole(stdoutArr, stderrArr, traceArr) {
  return {
    log: function () {
      var parts = Array.prototype.slice.call(arguments).map(safeFormat);
      var line = parts.join(" ");
      stdoutArr.push(line);
      if (traceArr.length < 40) traceArr.push("console.log: " + line);
    },
    info: function () {
      var parts = Array.prototype.slice.call(arguments).map(safeFormat);
      var line = parts.join(" ");
      stdoutArr.push(line);
      if (traceArr.length < 40) traceArr.push("console.info: " + line);
    },
    warn: function () {
      var parts = Array.prototype.slice.call(arguments).map(safeFormat);
      var line = parts.join(" ");
      stderrArr.push("[warn] " + line);
      if (traceArr.length < 40) traceArr.push("console.warn: " + line);
    },
    error: function () {
      var parts = Array.prototype.slice.call(arguments).map(safeFormat);
      var line = parts.join(" ");
      stderrArr.push("[error] " + line);
      if (traceArr.length < 40) traceArr.push("console.error: " + line);
    },
  };
}

function normalizeTestResult(raw, tc) {
  if (raw && typeof raw === "object" && "passed" in raw) {
    var out = {
      id: tc.id,
      name: tc.name,
      passed: Boolean(raw.passed),
      expected: raw.expected !== undefined ? String(raw.expected) : "true",
      actual: raw.actual !== undefined ? String(raw.actual) : String(Boolean(raw.passed)),
    };
    if (raw.error) out.error = String(raw.error);
    return out;
  }
  return {
    id: tc.id,
    name: tc.name,
    passed: Boolean(raw),
    expected: "true",
    actual: safeFormat(raw),
  };
}

self.onmessage = function (event) {
  var data = event.data;
  if (!data || !data.kind) return;

  if (data.kind === "trace") {
    var stdoutArr = [];
    var stderrArr = [];
    var traceArr = [];
    var errorMsg = undefined;
    var sandboxConsole = makeConsole(stdoutArr, stderrArr, traceArr);

    try {
      traceArr.push("trace:start (" + data.code.split("\\n").length + " lines)");
      var fn = new Function("console", '"use strict";\\n' + data.code);
      var returnVal = fn(sandboxConsole);
      if (returnVal !== undefined && traceArr.length < 40) {
        traceArr.push("return: " + safeFormat(returnVal));
      }
      traceArr.push("trace:end");
    } catch (err) {
      errorMsg = err && err.stack ? String(err.name + ": " + err.message) : String(err);
      traceArr.push("error: " + errorMsg);
    }

    self.postMessage({
      kind: "trace",
      stdout: stdoutArr.join("\\n"),
      stderr: stderrArr.join("\\n"),
      traceLines: traceArr,
      error: errorMsg,
    });
    return;
  }

  if (data.kind === "tests") {
    var results = [];
    var testCases = Array.isArray(data.testCases) ? data.testCases : [];

    for (var i = 0; i < testCases.length; i++) {
      var tc = testCases[i];
      var outLogs = [];
      var errLogs = [];
      var trLogs = [];
      var testConsole = makeConsole(outLogs, errLogs, trLogs);

      try {
        var wrapped =
          '"use strict";\\n' +
          data.patchedCode +
          '\\n;return (function(){\\n' +
          tc.code +
          '\\n})();';
        var runner = new Function("console", wrapped);
        var raw = runner(testConsole);
        results.push(normalizeTestResult(raw, tc));
      } catch (err) {
        var msg = err && err.message ? String(err.name + ": " + err.message) : String(err);
        results.push({
          id: tc.id,
          name: tc.name,
          passed: false,
          expected: "No runtime error",
          actual: msg,
          error: msg,
        });
      }
    }

    self.postMessage({
      kind: "tests",
      results: results,
    });
  }
};
`;

function runInWorker<T extends WorkerResponse>(payload: unknown, timeoutMs = WORKER_TIMEOUT_MS): Promise<T> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([WORKER_SOURCE], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    const worker = new Worker(workerUrl);

    let settled = false;

    const cleanup = () => {
      worker.terminate();
      URL.revokeObjectURL(workerUrl);
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Execution timed out after ${timeoutMs}ms (possible infinite loop).`));
    }, timeoutMs);

    worker.onmessage = (event: MessageEvent<T>) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve(event.data);
    };

    worker.onerror = (event: ErrorEvent) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      reject(new Error(event.message || 'JavaScript sandbox worker error.'));
    };

    worker.postMessage(payload);
  });
}

/**
 * Lightweight best-effort stripping of common TypeScript annotations so
 * browser trace execution works cleanly on simple TS snippets without a full compiler.
 */
function stripTypeScriptAnnotations(code: string): string {
  return code
    .replace(/^\s*import\s+type\s+[^;]+;?\s*$/gm, '')
    .replace(/^\s*(?:export\s+)?(?:interface|type)\s+\w+[\s\S]*?(?:\n\}|;)\s*$/gm, '')
    .replace(/\bas\s+[A-Za-z_][\w<>\[\]|&\s]*/g, '')
    .replace(/:\s*(?:string|number|boolean|any|unknown|void|never|null|undefined|object|Record<[^>]+>|Array<[^>]+>|[A-Z][\w<>\[\]]*)(?:\[\])*(?:\s*\|\s*(?:string|number|boolean|any|unknown|void|never|null|undefined|object|[A-Z][\w<>\[\]]*))*/g, '')
    .replace(/\bexport\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/g, '');
}

export async function runJsTrace(
  code: string,
  toolRequestId = 'manual-trace',
  isTypeScript = false,
): Promise<ToolResult> {
  const startedAt = performance.now();
  const executableCode = isTypeScript ? stripTypeScriptAnnotations(code) : code;
  try {
    const response = await runInWorker<TraceWorkerResponse>({
      kind: 'trace',
      code: executableCode,
    });
    return {
      toolRequestId,
      tool: 'run_trace',
      stdout: response.stdout,
      stderr: response.stderr || undefined,
      traceLines: response.traceLines,
      error: response.error || undefined,
      durationMs: Math.round(performance.now() - startedAt),
      executedAt: new Date().toISOString(),
    };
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

export async function runJsTests(patchedCode: string, testCases: TestCase[]): Promise<TestResult[]> {
  if (testCases.length === 0) {
    return [];
  }
  try {
    const response = await runInWorker<TestsWorkerResponse>({
      kind: 'tests',
      patchedCode,
      testCases,
    });
    return response.results;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return testCases.map((tc) => ({
      id: tc.id,
      name: tc.name,
      passed: false,
      expected: 'Sandbox execution succeeds',
      actual: message,
      error: message,
    }));
  }
}
