/**
 * StorageService — Story 2.3: Driver Identity Verification Upload
 *                  Story 15-3: National ID private bucket + signed URLs
 *
 * Wraps Firebase Admin Storage (Google Cloud Storage) for:
 *  - Uploading files from in-memory buffers (no disk writes)
 *  - Uploading files from a local disk path via stream
 *  - Generating time-limited signed read URLs (15-min for admin, 60-min default)
 *  - Generating presigned write URLs for direct client → GCS upload (5-min)
 *
 * Files are stored as PRIVATE; direct bucket access is blocked by default
 * Firebase Storage security rules (only Admin SDK can read/write).
 */
import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common'
import * as fs from 'fs'
import * as path from 'path'
import * as admin from 'firebase-admin'

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name)

  private isLocalMockStorageEnabled(): boolean {
    return process.env['NODE_ENV'] !== 'production'
      && process.env['LOCAL_AUTH_MODE'] === 'mock'
      && admin.apps.length === 0
  }

  private localStoragePath(destination: string): string {
    const root = path.resolve(process.env['LOCAL_STORAGE_DIR'] ?? '.local-storage')
    const target = path.resolve(root, destination)
    if (!target.startsWith(root + path.sep)) {
      throw new Error('Invalid storage destination')
    }
    return target
  }

  /**
   * Upload a file buffer to Firebase Storage.
   * Files are NOT publicly accessible — only reachable via Admin SDK or signed URLs.
   *
   * @param buffer - Raw file content
   * @param mimeType - MIME type (e.g., 'image/jpeg')
   * @param destination - Full storage path (e.g., 'drivers/{userId}/national-id.jpg')
   * @returns The storage path that was saved (same as destination)
   */
  async uploadFile(buffer: Buffer, mimeType: string, destination: string): Promise<string> {
    try {
      if (this.isLocalMockStorageEnabled()) {
        const localPath = this.localStoragePath(destination)
        fs.mkdirSync(path.dirname(localPath), { recursive: true })
        fs.writeFileSync(localPath, buffer)
        this.logger.warn(`LOCAL_AUTH_MODE=mock: file stored locally at ${localPath} (${mimeType})`)
        return destination
      }

      const bucket = admin.storage().bucket()
      const file = bucket.file(destination)

      await file.save(buffer, {
        metadata: { contentType: mimeType },
        // No public: true — files remain private (Admin SDK access only)
      })

      this.logger.log(`File uploaded to ${destination} (${buffer.length} bytes)`)
      return destination
    } catch (err) {
      this.logger.error(`Storage upload failed for ${destination}: ${String(err)}`)
      throw new InternalServerErrorException({
        message: 'فشل رفع الملف — حاول مرة أخرى',
        code: 'STORAGE_UPLOAD_FAILED',
      })
    }
  }

  /**
   * Upload a file from a local disk path to Firebase Storage via streaming.
   * Avoids loading the entire file into Node.js heap — reads from disk in chunks.
   *
   * @param filePath - Local filesystem path (e.g., OS temp file from diskStorage)
   * @param mimeType - MIME type (e.g., 'image/jpeg')
   * @param destination - Full storage path (e.g., 'drivers/{userId}/national-id.jpg')
   * @returns The storage path that was saved (same as destination)
   */
  async uploadFileFromPath(filePath: string, mimeType: string, destination: string): Promise<string> {
    try {
      if (this.isLocalMockStorageEnabled()) {
        const localPath = this.localStoragePath(destination)
        fs.mkdirSync(path.dirname(localPath), { recursive: true })
        fs.copyFileSync(filePath, localPath)
        const stat = fs.statSync(localPath)
        this.logger.warn(`LOCAL_AUTH_MODE=mock: file copied locally to ${localPath} (${stat.size} bytes, ${mimeType})`)
        return destination
      }

      const bucket = admin.storage().bucket()
      const file = bucket.file(destination)

      await new Promise<void>((resolve, reject) => {
        const readStream = fs.createReadStream(filePath)
        const writeStream = file.createWriteStream({
          metadata: { contentType: mimeType },
          // No public: true — files remain private (Admin SDK access only)
        })
        readStream.on('error', reject)
        writeStream.on('error', reject)
        writeStream.on('finish', resolve)
        readStream.pipe(writeStream)
      })

      const stat = fs.statSync(filePath)
      this.logger.log(`File streamed to ${destination} (${stat.size} bytes)`)
      return destination
    } catch (err) {
      this.logger.error(`Storage upload failed for ${destination}: ${String(err)}`)
      throw new InternalServerErrorException({
        message: 'فشل رفع الملف — حاول مرة أخرى',
        code: 'STORAGE_UPLOAD_FAILED',
      })
    }
  }

  /**
   * Delete a file from Firebase Storage (used for two-phase commit compensation).
   *
   * @param storagePath - GCS path to delete (e.g., 'drivers/{userId}/national-id.jpg')
   */
  async deleteFile(storagePath: string): Promise<void> {
    try {
      if (this.isLocalMockStorageEnabled()) {
        const localPath = this.localStoragePath(storagePath)
        if (fs.existsSync(localPath)) fs.unlinkSync(localPath)
        this.logger.warn(`LOCAL_AUTH_MODE=mock: local file deleted from ${localPath}`)
        return
      }

      const bucket = admin.storage().bucket()
      await bucket.file(storagePath).delete({ ignoreNotFound: true })
      this.logger.log(`File deleted from storage: ${storagePath}`)
    } catch (err) {
      // Log but do not rethrow — deletion is best-effort compensation
      this.logger.warn(`Storage delete failed for ${storagePath}: ${String(err)}`)
    }
  }

  /**
   * Generate a signed URL for time-limited READ access.
   * Story 15-3: Admin views use 15-minute expiry; general use defaults to 60 minutes.
   *
   * @param storagePath - GCS object key stored in the database
   * @param expiresInMinutes - URL validity in minutes (default: 60)
   * @returns Signed HTTPS URL valid for the specified duration
   */
  async getSignedUrl(storagePath: string, expiresInMinutes = 60): Promise<string> {
    try {
      if (this.isLocalMockStorageEnabled()) {
        const localPath = this.localStoragePath(storagePath)
        return `file://${localPath.replace(/\\/g, '/')}`
      }

      const bucket = admin.storage().bucket()
      const file = bucket.file(storagePath)

      const expiresAt = Date.now() + expiresInMinutes * 60 * 1000

      const [signedUrl] = await file.getSignedUrl({
        action: 'read',
        expires: expiresAt,
      })

      return signedUrl
    } catch (err) {
      this.logger.error(`Signed URL generation failed for ${storagePath}: ${String(err)}`)
      throw new InternalServerErrorException({
        message: 'فشل تحميل الملف — حاول مرة أخرى',
        code: 'STORAGE_SIGNED_URL_FAILED',
      })
    }
  }

  /**
   * Generate a presigned WRITE URL for direct client → GCS upload.
   * Story 15-3: Driver uploads national ID / selfie directly to GCS (5-min expiry).
   *
   * @param objectKey - GCS destination path (e.g., 'drivers/{userId}/national-id.jpg')
   * @param expiresInSeconds - URL validity in seconds (default: 300 = 5 min)
   * @param contentType - Expected MIME type (enforced by GCS during PUT)
   * @returns Signed HTTPS URL that accepts an HTTP PUT with the raw file body
   */
  async generatePresignedWriteUrl(
    objectKey: string,
    expiresInSeconds = 300,
    contentType = 'image/jpeg',
  ): Promise<string> {
    try {
      if (this.isLocalMockStorageEnabled()) {
        const localPath = this.localStoragePath(objectKey)
        return `file://${localPath.replace(/\\/g, '/')}?write=true&contentType=${encodeURIComponent(contentType)}`
      }

      const bucket = admin.storage().bucket()
      const file = bucket.file(objectKey)

      const expiresAt = Date.now() + expiresInSeconds * 1000

      const [signedUrl] = await file.getSignedUrl({
        action: 'write',
        expires: expiresAt,
        contentType,
      })

      this.logger.log(`Presigned write URL generated for ${objectKey} (${expiresInSeconds}s)`)
      return signedUrl
    } catch (err) {
      this.logger.error(`Presigned write URL generation failed for ${objectKey}: ${String(err)}`)
      throw new InternalServerErrorException({
        message: 'فشل إنشاء رابط الرفع — حاول مرة أخرى',
        code: 'STORAGE_PRESIGN_FAILED',
      })
    }
  }
}
