declare const __DEMO__: boolean;
declare const __SERVER__: string;

interface BarcodeDetectorResult {
  rawValue: string;
}
declare class BarcodeDetector {
  constructor(options: { formats: string[] });
  static getSupportedFormats(): Promise<string[]>;
  detect(from: CanvasImageSource): Promise<BarcodeDetectorResult[]>;
}

interface ScriptURLPolicy {
  createScriptURL(url: string): string;
}
declare const trustedTypes: { createPolicy(name: string, rules: ScriptURLPolicy): ScriptURLPolicy } | undefined;
