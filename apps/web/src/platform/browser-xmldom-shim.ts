interface XmlDomErrorHandler {
  error?: (message: string) => void;
  fatalError?: (message: string) => void;
  warning?: (message: string) => void;
}

interface XmlDomParserOptions {
  errorHandler?: XmlDomErrorHandler;
}

export class DOMParser {
  private readonly errorHandler?: XmlDomErrorHandler;

  constructor(options?: XmlDomParserOptions) {
    this.errorHandler = options?.errorHandler;
  }

  parseFromString(source: string, mimeType: DOMParserSupportedType) {
    const parser = new globalThis.DOMParser();
    const document = parser.parseFromString(source, mimeType);
    const root = document.documentElement;
    const parserError =
      root?.localName === "parsererror"
        ? root
        : document.getElementsByTagName("parsererror")[0];

    if (parserError) {
      const message =
        parserError.textContent?.trim() || "Invalid XML document.";
      this.errorHandler?.fatalError?.(message);
    }

    return document;
  }
}

export const XMLSerializer = globalThis.XMLSerializer;
