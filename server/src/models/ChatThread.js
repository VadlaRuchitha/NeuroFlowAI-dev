import mongoose from 'mongoose';
const schema = new mongoose.Schema({ userId: String, workspaceId: String, title: String }, { timestamps: true });
export default mongoose.models.ChatThread || mongoose.model('ChatThread', schema);
