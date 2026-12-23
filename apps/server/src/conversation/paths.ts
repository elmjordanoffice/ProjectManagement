/** Where a conversation's files are sent and read. Each read is through a link signed for one person, for five minutes. */
export const conversationPaths = {
  upload: (projectId: string) => `/api/projects/${projectId}/conversation/files`,
  file: (fileId: string) => `/api/conversation/files/${fileId}`,
  thumbnail: (fileId: string) => `/api/conversation/files/${fileId}/thumbnail`,
};
