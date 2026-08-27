import mongoose from 'mongoose'

const requestSchema = new mongoose.Schema({
  user_id: { type: String, required: true },
  patient_name: { type: String, required: true, trim: true },
  hospital: { type: String, required: true, trim: true },
  location: { type: String, required: true, trim: true },
  blood_group: { type: String, required: true },
  date_needed: { type: String, required: true },
  urgency: { type: String, default: 'Normal' },
  contact: {
    name: { type: String, required: true },
    phone: { type: String, default: '' },
    email: { type: String, default: '' }
  },
  createdAt: { type: Date, default: Date.now }
})

export default mongoose.model('Request', requestSchema)
