export class StringService {
    private static _instance: StringService;

    private constructor() {}

    public static get instance(): StringService {
        if (!StringService._instance) {
            StringService._instance = new StringService();
        }

        return StringService._instance;
    }

    public isNullOrWhitespace(value: string): boolean {
        if (value === null || value === undefined) {
            return true;
        }

        if (value.trim().length === 0) {
            return true;
        }

        return false;
    }

    /**
     * Normalizes free-text numeric input to a whole number between 0 and 100 (inclusive).
     * Strips every non-digit character (letters, "-", "+", ".", spaces, symbols), then clamps the result.
     * Returns an empty string when no digits remain.
     */
    public normalizeTo0to100(raw: string): string {
        const digitsOnly = raw.replace(/\D/g, "");

        if (digitsOnly === "") return "";

        const n = Number.parseInt(digitsOnly, 10);
        const clamped = Math.min(100, Math.max(0, n));

        return String(clamped);
    }
}
