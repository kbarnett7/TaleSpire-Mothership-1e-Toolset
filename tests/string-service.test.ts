import { StringService } from "../src/lib/services/string-service";

describe("StringService", () => {
    it.each([
        ["", ""],
        ["abc", ""],
        ["-", ""],
        ["0", "0"],
        ["00", "0"],
        ["7", "7"],
        ["42", "42"],
        ["100", "100"],
        ["101", "100"],
        ["999", "100"],
        ["-5", "5"],
        ["4.5", "45"],
        ["+12", "12"],
        [" 3 4 ", "34"],
        ["1a2b", "12"],
    ])("normalizeTo0to100(): input %p should return %p", (raw: string, expected: string) => {
        // Arrange
        const service = StringService.instance;

        // Act
        const result = service.normalizeTo0to100(raw);

        // Assert
        expect(result).toBe(expected);
    });
});
