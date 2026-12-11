export function PartialType<T extends new (...args: any[]) => any>(base: T): T {
    return class extends base { } as T;
}