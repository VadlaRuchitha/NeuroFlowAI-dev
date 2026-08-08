import mongoose from 'mongoose';
const schema = new mongoose.Schema({ userId: String, workspaceId: String, threadId: String, role: String, content: String, citations: [mongoose.Schema.Types.Mixed] }, { timestamps: true });
export default mongoose.models.ChatMessage || mongoose.model('ChatMessage', schema);
