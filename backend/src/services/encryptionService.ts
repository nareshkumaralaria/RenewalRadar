import { EncryptionService } from '../utils/encryption';
import { logger } from '../utils/logger';

export class EncryptionManager {
    private static initialized = false;

    /**
     * Initialize and verify encryption setup
     */
    static async initialize(): Promise<void> {
        try {
            logger.info('Initializing encryption service...');

            // Check if encryption key is configured
            if (!process.env.ENCRYPTION_KEY) {
                const newKey = EncryptionService.generateEncryptionKey();
                logger.warn('ENCRYPTION_KEY not found in environment variables.');
                logger.warn(`Generated new encryption key: ${newKey}`);
                logger.warn('Please add this key to your .env file as ENCRYPTION_KEY=<key>');
                throw new Error('ENCRYPTION_KEY environment variable is required');
            }

            // Verify encryption setup
            const isValid = EncryptionService.verifyEncryptionSetup();
            if (!isValid) {
                throw new Error('Encryption setup verification failed');
            }

            this.initialized = true;
            logger.info('Encryption service initialized successfully');
        } catch (error) {
            logger.error('Failed to initialize encryption service:', error);
            throw error;
        }
    }

    /**
     * Check if encryption service is initialized
     */
    static isInitialized(): boolean {
        return this.initialized;
    }

    /**
     * Encrypt sensitive data with validation
     */
    static async encryptSensitiveData(data: string, fieldName?: string): Promise<string> {
        try {
            if (!this.initialized) {
                throw new Error('Encryption service not initialized');
            }

            if (!data || typeof data !== 'string') {
                throw new Error('Data must be a non-empty string');
            }

            const encrypted = EncryptionService.encrypt(data);

            if (fieldName) {
                logger.debug(`Encrypted sensitive field: ${fieldName}`);
            }

            return encrypted;
        } catch (error) {
            logger.error(`Failed to encrypt sensitive data${fieldName ? ` for field ${fieldName}` : ''}:`, error);
            throw error;
        }
    }

    /**
     * Decrypt sensitive data with validation
     */
    static async decryptSensitiveData(encryptedData: string, fieldName?: string): Promise<string> {
        try {
            if (!this.initialized) {
                throw new Error('Encryption service not initialized');
            }

            if (!encryptedData || typeof encryptedData !== 'string') {
                throw new Error('Encrypted data must be a non-empty string');
            }

            const decrypted = EncryptionService.decrypt(encryptedData);

            if (fieldName) {
                logger.debug(`Decrypted sensitive field: ${fieldName}`);
            }

            return decrypted;
        } catch (error) {
            logger.error(`Failed to decrypt sensitive data${fieldName ? ` for field ${fieldName}` : ''}:`, error);
            throw error;
        }
    }

    /**
     * Hash sensitive data for comparison
     */
    static async hashSensitiveData(data: string): Promise<string> {
        try {
            if (!this.initialized) {
                throw new Error('Encryption service not initialized');
            }

            return EncryptionService.hash(data);
        } catch (error) {
            logger.error('Failed to hash sensitive data:', error);
            throw error;
        }
    }

    /**
     * Securely compare encrypted values
     */
    static async compareEncryptedData(encrypted1: string, encrypted2: string): Promise<boolean> {
        try {
            if (!this.initialized) {
                throw new Error('Encryption service not initialized');
            }

            return EncryptionService.secureCompare(encrypted1, encrypted2);
        } catch (error) {
            logger.error('Failed to compare encrypted data:', error);
            return false;
        }
    }

    /**
     * Generate a new encryption key (for key rotation)
     */
    static generateNewEncryptionKey(): string {
        return EncryptionService.generateEncryptionKey();
    }

    /**
     * Validate encryption key format
     */
    static validateEncryptionKey(key: string): boolean {
        try {
            return key.length === 64 && /^[0-9a-f]+$/i.test(key);
        } catch (error) {
            return false;
        }
    }

    /**
     * Get encryption statistics (for monitoring)
     */
    static getEncryptionStats(): { initialized: boolean; keyConfigured: boolean } {
        return {
            initialized: this.initialized,
            keyConfigured: !!process.env.ENCRYPTION_KEY
        };
    }
}