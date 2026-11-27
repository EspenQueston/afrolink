/// <reference types="vitest/globals" />

interface ImportMetaGlobOptions<Eager extends boolean, AsType extends string> {
  eager?: Eager;
  as?: AsType;
  import?: string;
  query?: string | Record<string, string | number | boolean>;
  exhaustive?: boolean;
}

interface ImportMeta {
  readonly glob: {
    <T = unknown>(
      pattern: string | string[],
      options: ImportMetaGlobOptions<true, string>
    ): Record<string, T>;
    (
      pattern: string | string[],
      options?: ImportMetaGlobOptions<false, string>
    ): Record<string, () => Promise<unknown>>;
    <T = unknown>(
      pattern: string | string[],
      options?: ImportMetaGlobOptions<boolean, string>
    ): Record<string, T | (() => Promise<T>)>;
  };
}
