import mongoose from 'mongoose';

const chunk = new mongoose.Schema({
  chunkId: { type: String, required: true },
  text: { type: String, required: true },
  pageNumber: Number,
  chunkIndex: { type: Number, required: true },
}, { _id: false });

const schema = new mongoose.Schema({
  filename: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  chunkCount: { type: Number, required: true },
  chunks: { type: [chunk], select: false },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  demoKey: { type: String, unique: true, sparse: true, select: false },
}, { timestamps: true });

export default mongoose.model('Document', schema);
