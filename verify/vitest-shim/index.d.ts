export declare function describe(name: string, fn: () => void): void;
export declare function it(name: string, fn: () => void | Promise<void>): void;
export declare const test: typeof it;
interface M { toBe(x: unknown): void; toEqual(x: unknown): void; toStrictEqual(x: unknown): void; toBeNull(): void; toBeDefined(): void; toBeUndefined(): void; toBeTruthy(): void; toBeFalsy(): void; toBeGreaterThan(x: number): void; toBeGreaterThanOrEqual(x: number): void; toBeLessThan(x: number): void; toBeLessThanOrEqual(x: number): void; toContain(x: unknown): void; toHaveLength(n: number): void; toMatchObject(x: unknown): void }
export declare function expect(v: unknown, msg?: string): M & { not: M };
