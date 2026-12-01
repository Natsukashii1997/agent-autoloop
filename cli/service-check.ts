import type { RunningUp } from "../host/service.ts";

function assertNever(value: never): never {
  throw new Error(`Unhandled process status: ${String(value)}`);
}

export function loginProcessIsElevated(
  probe: RunningUp,
  aboveDesktop: (pid: number) => boolean,
  warn: (message: string) => void = console.warn,
) {
  switch (probe.status) {
    case "unknown":
      warn("没能确认登录任务拉起的中台权限，请检查进程权限。");
      return false;
    case "gone":
      return false;
    case "alive":
      return aboveDesktop(probe.pid);
    default:
      return assertNever(probe);
  }
}
