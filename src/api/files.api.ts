import axios from 'axios';
import { http } from '@/lib/http';
import { compactParams } from '@/lib/params';
import type { ApiResponse, PageResponse } from '@/types/api';

export type FileCategory =
  | 'EXAM_DOCUMENT'
  | 'OCR_IMAGE'
  | 'USER_AVATAR'
  | 'ATTACHMENT'
  | 'EXPORT_FILE'
  | 'MEDIA_IMAGE'
  | 'MEDIA_AUDIO'
  | 'MEDIA_VIDEO'
  | 'COMMENT_ATTACHMENT'
  | 'LESSON_MATERIAL'
  | 'SUBMISSION_ATTACHMENT';

export type FileVisibility = 'PRIVATE' | 'PUBLIC';
export type FileStatus = 'PENDING_UPLOAD' | 'ACTIVE' | 'DELETED';

export interface FileResponse {
  id: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  checksumSha256: string;
  etag: string | null;
  category: FileCategory;
  visibility: FileVisibility;
  status: FileStatus;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface PresignDownloadResponse {
  fileId: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  downloadUrl: string;
  expiresAt: string;
}

export interface PresignUploadRequest {
  filename: string;
  contentType: string;
  sizeBytes: number;
  category: FileCategory;
  visibility?: FileVisibility;
}

export interface PresignUploadResponse {
  fileId: string;
  uploadUrl: string;
  method: string;
  requiredHeaders: Record<string, string>;
  expiresAt: string;
}

export interface FileSearchParams {
  keyword?: string;
  category?: FileCategory | '';
  status?: FileStatus | '';
  visibility?: FileVisibility | '';
  ownerId?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export const filesApi = {
  async uploadFile(
    file: File,
    category: FileCategory,
    visibility: FileVisibility = 'PRIVATE',
  ): Promise<FileResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await http.post<ApiResponse<FileResponse>>('/files/upload', formData, {
      params: { category, visibility },
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data;
  },

  async createPresignedUpload(payload: PresignUploadRequest): Promise<PresignUploadResponse> {
    const res = await http.post<ApiResponse<PresignUploadResponse>>(
      '/files/presign-upload',
      payload,
    );
    return res.data.data;
  },

  async confirmPresignedUpload(fileId: string): Promise<FileResponse> {
    const res = await http.post<ApiResponse<FileResponse>>(`/files/${fileId}/confirm`);
    return res.data.data;
  },

  async uploadViaPresigned(
    file: File,
    category: FileCategory,
    visibility: FileVisibility = 'PRIVATE',
  ): Promise<FileResponse> {
    const contentType = file.type || 'application/octet-stream';
    const presigned = await this.createPresignedUpload({
      filename: file.name,
      contentType,
      sizeBytes: file.size,
      category,
      visibility,
    });
    try {
      await axios.put(presigned.uploadUrl, file, {
        headers: presigned.requiredHeaders,
        timeout: 120_000,
      });
      return await this.confirmPresignedUpload(presigned.fileId);
    } catch (err) {
      await this.deleteFile(presigned.fileId).catch(() => {});
      throw err;
    }
  },

  async searchFiles(params: FileSearchParams = {}): Promise<PageResponse<FileResponse>> {
    const res = await http.get<ApiResponse<PageResponse<FileResponse>>>('/files', {
      params: compactParams(params),
    });
    return res.data.data;
  },

  async getFile(fileId: string): Promise<FileResponse> {
    const res = await http.get<ApiResponse<FileResponse>>(`/files/${fileId}`);
    return res.data.data;
  },

  async getPresignedDownload(
    fileId: string,
    inline = true,
    ttlSeconds?: number,
  ): Promise<PresignDownloadResponse> {
    const res = await http.get<ApiResponse<PresignDownloadResponse>>(
      `/files/${fileId}/presign-download`,
      { params: compactParams({ inline, ttlSeconds }) },
    );
    return res.data.data;
  },

  async downloadFile(fileId: string, inline = false): Promise<Blob> {
    const res = await http.get<Blob>(`/files/${fileId}/download`, {
      params: { inline },
      responseType: 'blob',
    });
    return res.data;
  },

  async deleteFile(fileId: string): Promise<void> {
    await http.delete(`/files/${fileId}`);
  },
};
