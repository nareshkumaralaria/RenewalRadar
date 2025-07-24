import { encrypt, decrypt, hashPassword, comparePassword } from '../../src/utils/encryption';

describe('Encryption Utilities', () => {
    describe('encrypt and decrypt', () => {
        it('should encrypt and decrypt text correctly', () => {
            const originalText = 'This is a secret message';

            const encrypted = encrypt(originalText);
            expect(encrypted).toBeDefined();
            expect(encrypted).not.toBe(originalText);
            expect(encrypted.length).toBeGreaterThan(0);

            const decrypted = decrypt(encrypted);
            expect(decrypted).toBe(originalText);
        });

        it('should produce different encrypted values for same input', () => {
            const text = 'same input text';

            const encrypted1 = encrypt(text);
            const encrypted2 = encrypt(text);

            expect(encrypted1).not.toBe(encrypted2);
            expect(decrypt(encrypted1)).toBe(text);
            expect(decrypt(encrypted2)).toBe(text);
        });

        it('should handle empty strings', () => {
            const encrypted = encrypt('');
            expect(encrypted).toBeDefined();

            const decrypted = decrypt(encrypted);
            expect(decrypted).toBe('');
        });

        it('should handle special characters and unicode', () => {
            const specialText = '🔐 Special chars: !@#$%^&*()_+ 中文 العربية';

            const encrypted = encrypt(specialText);
            const decrypted = decrypt(encrypted);

            expect(decrypted).toBe(specialText);
        });

        it('should handle long text', () => {
            const longText = 'A'.repeat(10000);

            const encrypted = encrypt(longText);
            const decrypted = decrypt(encrypted);

            expect(decrypted).toBe(longText);
        });

        it('should throw error for invalid encrypted data', () => {
            expect(() => decrypt('invalid-encrypted-data')).toThrow();
            expect(() => decrypt('')).toThrow();
            expect(() => decrypt('not:valid:format')).toThrow();
        });
    });

    describe('hashPassword and comparePassword', () => {
        it('should hash password correctly', async () => {
            const password = 'mySecurePassword123!';

            const hashedPassword = await hashPassword(password);

            expect(hashedPassword).toBeDefined();
            expect(hashedPassword).not.toBe(password);
            expect(hashedPassword.length).toBeGreaterThan(0);
            expect(hashedPassword.startsWith('$2')).toBe(true); // bcrypt hash format
        });

        it('should produce different hashes for same password', async () => {
            const password = 'samePassword';

            const hash1 = await hashPassword(password);
            const hash2 = await hashPassword(password);

            expect(hash1).not.toBe(hash2);

            // Both hashes should be valid for the same password
            const isValid1 = await comparePassword(password, hash1);
            const isValid2 = await comparePassword(password, hash2);

            expect(isValid1).toBe(true);
            expect(isValid2).toBe(true);
        });

        it('should compare passwords correctly', async () => {
            const password = 'testPassword123';
            const wrongPassword = 'wrongPassword456';

            const hashedPassword = await hashPassword(password);

            const isCorrect = await comparePassword(password, hashedPassword);
            const isWrong = await comparePassword(wrongPassword, hashedPassword);

            expect(isCorrect).toBe(true);
            expect(isWrong).toBe(false);
        });

        it('should handle empty passwords', async () => {
            const emptyPassword = '';

            const hashedPassword = await hashPassword(emptyPassword);
            const isValid = await comparePassword(emptyPassword, hashedPassword);

            expect(isValid).toBe(true);
        });

        it('should handle special characters in passwords', async () => {
            const specialPassword = '!@#$%^&*()_+{}|:"<>?[]\\;\',./ 中文';

            const hashedPassword = await hashPassword(specialPassword);
            const isValid = await comparePassword(specialPassword, hashedPassword);

            expect(isValid).toBe(true);
        });

        it('should handle long passwords', async () => {
            const longPassword = 'A'.repeat(1000);

            const hashedPassword = await hashPassword(longPassword);
            const isValid = await comparePassword(longPassword, hashedPassword);

            expect(isValid).toBe(true);
        });

        it('should return false for invalid hash format', async () => {
            const password = 'testPassword';
            const invalidHash = 'not-a-valid-hash';

            const isValid = await comparePassword(password, invalidHash);
            expect(isValid).toBe(false);
        });

        it('should be case sensitive', async () => {
            const password = 'CaseSensitive';
            const hashedPassword = await hashPassword(password);

            const correctCase = await comparePassword('CaseSensitive', hashedPassword);
            const wrongCase = await comparePassword('casesensitive', hashedPassword);

            expect(correctCase).toBe(true);
            expect(wrongCase).toBe(false);
        });
    });

    describe('Security Properties', () => {
        it('should use sufficient salt rounds for password hashing', async () => {
            const password = 'testPassword';
            const start = Date.now();

            await hashPassword(password);

            const duration = Date.now() - start;
            // Hashing should take some time (indicating sufficient rounds)
            expect(duration).toBeGreaterThan(50); // At least 50ms
        });

        it('should produce cryptographically secure encrypted data', () => {
            const text = 'sensitive data';
            const encryptions = new Set();

            // Generate multiple encryptions and ensure they're all unique
            for (let i = 0; i < 100; i++) {
                const encrypted = encrypt(text);
                expect(encryptions.has(encrypted)).toBe(false);
                encryptions.add(encrypted);
            }

            expect(encryptions.size).toBe(100);
        });

        it('should handle concurrent encryption/decryption operations', async () => {
            const texts = Array.from({ length: 50 }, (_, i) => `Message ${i}`);

            const encryptPromises = texts.map(text => Promise.resolve(encrypt(text)));
            const encrypted = await Promise.all(encryptPromises);

            const decryptPromises = encrypted.map(enc => Promise.resolve(decrypt(enc)));
            const decrypted = await Promise.all(decryptPromises);

            expect(decrypted).toEqual(texts);
        });

        it('should handle concurrent password operations', async () => {
            const passwords = Array.from({ length: 10 }, (_, i) => `Password${i}`);

            const hashPromises = passwords.map(pwd => hashPassword(pwd));
            const hashes = await Promise.all(hashPromises);

            const comparePromises = passwords.map((pwd, i) => comparePassword(pwd, hashes[i]));
            const results = await Promise.all(comparePromises);

            expect(results.every(result => result === true)).toBe(true);
        });
    });
});