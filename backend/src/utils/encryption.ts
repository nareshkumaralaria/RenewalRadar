import crypto from 'crypto';
import { logger } from './logger';

export class EncryptionService {
    private static readonly ALGORITHM = 'aes-256-gcm';
    private static readonly KEY_LENGTH = 32; // 256 bits
    private static readonly IV_LENGTH = 16; // 128 bits
    private static readonly TAG_LENGTH = 16; // 128 bits

    private static encryptionKey: Buffer | null = null;

    /**
     * Initialize encryption key from environment variable
     */
    private static getEncryptionKey(): Buffer {
        if (!this.encryptionKey) {
            const keyString = process.env.ENCRYPTION_KEY;

            if (!keyString) {
                throw new Error('ENCRYPTION_KEY environment variable is required');
            }

            if (keyString.length !== 64) { // 32 bytes = 64 hex characters
                throw new Error('ENCRYPTION_KEY must be 64 characters long (32 bytes in hex)');
            }

            try {
                this.encryptionKey = Buffer.from(keyString, 'hex');
            } catch (error) {
                throw new Error('ENCRYPTION_KEY must be a valid hex string');
            }
        }

        return this.encryptionKey;
    }

    /**
     * Generate a random encryption key (for setup purposes)
     */
    static generateEncryptionKey(): string {
        return crypto.randomBytes(this.KEY_LENGTH).toString('hex');
    }

    /**
     * Encrypt sensitive data
     */
    static encrypt(plaintext: string): string {
        try {
            if (!plaintext || typeof plaintext !== 'string') {
                throw new Error('Plaintext must be a non-empty string');
            }

            const key = this.getEncryptionKey();
            const iv = crypto.randomBytes(this.IV_LENGTH);

            const cipher = crypto.createCipheriv(this.ALGORITHM, key, iv);
            cipher.setAAD(Buffer.from('api-subscription-manager', 'utf8'));

            let encrypted = cipher.update(plaintext, 'utf8', 'hex');
            encrypted += cipher.final('hex');

            const tag = cipher.getAuthTag();

            // Combine IV + tag + encrypted data
            const combined = iv.toString('hex') + tag.toString('hex') + encrypted;

            return combined;
        } catch (error) {
            logger.error('Encryption failed:', error);
            throw new Error('Failed to encrypt data');
        }
    }

    /**
     * Decrypt sensitive data
     */
    static decrypt(encryptedData: string): string {
        try {
            if (!encryptedData || typeof encryptedData !== 'string') {
                throw new Error('Encrypted data must be a non-empty string');
            }

            const key = this.getEncryptionKey();

            // Extract IV, tag, and encrypted data
            const ivHex = encryptedData.slice(0, this.IV_LENGTH * 2);
            const tagHex = encryptedData.slice(this.IV_LENGTH * 2, (this.IV_LENGTH + this.TAG_LENGTH) * 2);
            const encrypted = encryptedData.slice((this.IV_LENGTH + this.TAG_LENGTH) * 2);

            const iv = Buffer.from(ivHex, 'hex');
            const tag = Buffer.from(tagHex, 'hex');

            const decipher = crypto.createDecipheriv(this.ALGORITHM, key, iv);
            decipher.setAAD(Buffer.from('api-subscription-manager', 'utf8'));
            decipher.setAuthTag(tag);

            let decrypted = decipher.update(encrypted, 'hex', 'utf8');
            decrypted += decipher.final('utf8');

            return decrypted;
        } catch (error) {
            logger.error('Decryption failed:', error);
            throw new Error('Failed to decrypt data');
        }
    }

    /**
     * Hash sensitive data (one-way, for comparison purposes)
     */
    static hash(data: string): string {
        try {
            if (!data || typeof data !== 'string') {
                throw new Error('Data must be a non-empty string');
            }

            return crypto
                .createHash('sha256')
                .update(data + (process.env.ENCRYPTION_KEY || ''))
                .digest('hex');
        } catch (error) {
            logger.error('Hashing failed:', error);
            throw new Error('Failed to hash data');
        }
    }

    /**
     * Verify if encryption key is properly configured
     */
    static verifyEncryptionSetup(): boolean {
        try {
            const testData = 'test-encryption-data';
            const encrypted = this.encrypt(testData);
            const decrypted = this.decrypt(encrypted);

            return testData === decrypted;
        } catch (error) {
            logger.error('Encryption setup verification failed:', error);
            return false;
        }
    }

    /**
     * Secure comparison of encrypted values
     */
    static secureCompare(encrypted1: string, encrypted2: string): boolean {
        try {
            const decrypted1 = this.decrypt(encrypted1);
            const decrypted2 = this.decrypt(encrypted2);

            return crypto.timingSafeEqual(
                Buffer.from(decrypted1, 'utf8'),
                Buffer.from(decrypted2, 'utf8')
            );
        } catch (error) {
            logger.error('Secure comparison failed:', error);
            return false;
        }
    }
}