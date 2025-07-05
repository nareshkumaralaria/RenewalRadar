import { Schema } from 'mongoose';
import { EncryptionService } from './encryption';
import { logger } from './logger';

export interface EncryptionOptions {
    fields: string[];
    saltGenerator?: () => string;
}

/**
 * Mongoose plugin for field-level encryption
 */
export function encryptionPlugin(schema: Schema, options: EncryptionOptions) {
    const { fields } = options;

    // Pre-save middleware to encrypt specified fields
    schema.pre('save', function (next) {
        try {
            const doc = this as any;

            for (const field of fields) {
                if (doc.isModified(field) && doc[field]) {
                    // Only encrypt if the field is modified and not already encrypted
                    if (typeof doc[field] === 'string' && !isEncrypted(doc[field])) {
                        doc[field] = EncryptionService.encrypt(doc[field]);
                        logger.debug(`Encrypted field: ${field}`);
                    }
                }
            }

            next();
        } catch (error) {
            logger.error('Encryption middleware error:', error);
            next(error as Error);
        }
    });

    // Pre-update middleware to encrypt fields in update operations
    schema.pre(['updateOne', 'updateMany', 'findOneAndUpdate'], function (next) {
        try {
            const update = this.getUpdate() as any;

            if (update && typeof update === 'object') {
                // Handle $set operations
                if (update.$set) {
                    for (const field of fields) {
                        if (update.$set[field] && typeof update.$set[field] === 'string') {
                            if (!isEncrypted(update.$set[field])) {
                                update.$set[field] = EncryptionService.encrypt(update.$set[field]);
                                logger.debug(`Encrypted field in update: ${field}`);
                            }
                        }
                    }
                }

                // Handle direct field updates
                for (const field of fields) {
                    if (update[field] && typeof update[field] === 'string') {
                        if (!isEncrypted(update[field])) {
                            update[field] = EncryptionService.encrypt(update[field]);
                            logger.debug(`Encrypted field in direct update: ${field}`);
                        }
                    }
                }
            }

            next();
        } catch (error) {
            logger.error('Update encryption middleware error:', error);
            next(error as Error);
        }
    });

    // Add instance method to decrypt fields
    schema.methods.decryptField = function (fieldName: string): string | null {
        try {
            const encryptedValue = this[fieldName];
            if (!encryptedValue || typeof encryptedValue !== 'string') {
                return null;
            }

            if (isEncrypted(encryptedValue)) {
                return EncryptionService.decrypt(encryptedValue);
            }

            return encryptedValue;
        } catch (error) {
            logger.error(`Failed to decrypt field ${fieldName}:`, error);
            return null;
        }
    };

    // Add instance method to decrypt all encrypted fields
    schema.methods.decryptFields = function (): Record<string, string> {
        const decrypted: Record<string, string> = {};

        for (const field of fields) {
            const decryptedValue = this.decryptField(field);
            if (decryptedValue !== null) {
                decrypted[field] = decryptedValue;
            }
        }

        return decrypted;
    };

    // Add static method to find by encrypted field
    schema.statics.findByEncryptedField = async function (fieldName: string, value: string) {
        try {
            if (!fields.includes(fieldName)) {
                throw new Error(`Field ${fieldName} is not configured for encryption`);
            }

            // Get all documents and decrypt to find matches
            // Note: This is not efficient for large datasets, but necessary for encrypted fields
            const docs = await this.find({});
            const matches = [];

            for (const doc of docs) {
                const decryptedValue = doc.decryptField(fieldName);
                if (decryptedValue === value) {
                    matches.push(doc);
                }
            }

            return matches;
        } catch (error) {
            logger.error(`Failed to find by encrypted field ${fieldName}:`, error);
            throw error;
        }
    };

    // Add virtual fields for decrypted values (optional, use with caution)
    for (const field of fields) {
        const virtualName = `${field}Decrypted`;

        schema.virtual(virtualName).get(function (this: any) {
            return this.decryptField(field);
        });
    }
}

/**
 * Check if a string appears to be encrypted (basic heuristic)
 */
function isEncrypted(value: string): boolean {
    // Check if the string looks like our encrypted format (hex string of expected length)
    const minEncryptedLength = (16 + 16) * 2; // IV + TAG in hex
    return value.length > minEncryptedLength && /^[0-9a-f]+$/i.test(value);
}

/**
 * Utility function to create encrypted field schema definition
 */
export function createEncryptedField(required: boolean = false) {
    return {
        type: String,
        required,
        select: false, // Don't include in queries by default for security
    };
}

/**
 * Utility function to safely include encrypted fields in queries
 */
export function includeEncryptedFields(fields: string[]) {
    return fields.map(field => `+${field}`).join(' ');
}