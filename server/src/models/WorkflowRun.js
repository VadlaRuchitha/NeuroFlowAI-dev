import mongoose from 'mongoose';
const schema = new mongoose.Schema({ userId: String, workspaceId: String, type: String, status: String, title: String, input: mongoose.Schema.Types.Mixed, output: mongoose.Schema.Types.Mixed, citations: [mongoose.Schema.Types.Mixed], evaluation: mongoose.Schema.Types.Mixed, trace: [mongoose.Schema.Types.Mixed] }, { timestamps: true });
export default mongoose.models.WorkflowRun || mongoose.model('WorkflowRun', schema);
