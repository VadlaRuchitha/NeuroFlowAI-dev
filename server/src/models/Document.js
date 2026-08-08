import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true }, workspaceId: { type: String, required: true, index: true },
  originalName: String, storedName: String, mimeType: String, size: Number,
  fileType: String, status: { type: String, default: 'uploaded' }, extractedText: String,
  summary: String, pageCount: Number, uploadedAt: Date, metadata: mongoose.Schema.Types.Mixed, processingError: String
}, { timestamps: true });

export default mongoose.models.Document || mongoose.model('Document', documentSchema);
