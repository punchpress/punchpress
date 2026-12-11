export interface ExportTarget {
  command: string;
  id: string;
  includePng: boolean;
  includeSvg: boolean;
  name: string;
}

export interface ExportTargetInput {
  command: string;
  id?: string;
  includePng: boolean;
  includeSvg: boolean;
  name: string;
}

export interface ExportTargetRunResult {
  exitCode: number;
  message: string;
  ok: boolean;
  url?: string;
}
