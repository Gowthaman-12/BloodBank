import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { createHash } from 'crypto'
import User from './models/User.js'
import Request from './models/Request.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const PORT = process.env.PORT || 5000
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/bloodbank'
const DATA_PATH = path.join(__dirname, 'data', 'store.json')

app.use(cors())
app.use(express.json())

let storageMode = 'mongo'
let fileStore = { users: [], requests: [] }

function hashPassword(password) {
  return createHash('sha256').update(password).digest('hex')
}

function readFileStore() {
  if (!fs.existsSync(DATA_PATH)) {
    return
  }

  try {
    const content = fs.readFileSync(DATA_PATH, 'utf8')
    const parsed = JSON.parse(content)
    if (parsed && typeof parsed === 'object') {
      fileStore = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        requests: Array.isArray(parsed.requests) ? parsed.requests : []
      }
    }
  } catch {
    fileStore = { users: [], requests: [] }
  }
}

function persistFileStore() {
  fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true })
  fs.writeFileSync(DATA_PATH, JSON.stringify(fileStore, null, 2))
}

function userToPublic(user) {
  if (!user) return null
  return {
    id: user.id || user._id?.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    blood_group: user.blood_group,
    location: user.location,
    notes: user.notes || '',
    createdAt: user.createdAt
  }
}

function requestToPublic(request) {
  if (!request) return null
  return {
    id: request.id || request._id?.toString(),
    user_id: request.user_id,
    patient_name: request.patient_name,
    hospital: request.hospital,
    location: request.location,
    blood_group: request.blood_group,
    date_needed: request.date_needed,
    urgency: request.urgency,
    contact: request.contact,
    createdAt: request.createdAt
  }
}

async function connectDatabase() {
  try {
    await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 3000 })
    storageMode = 'mongo'
    console.log('Connected to MongoDB')
  } catch (error) {
    storageMode = 'file'
    console.warn('MongoDB not available, using file storage fallback:', error.message)
  }
}

async function seedData() {
  const seedUsers = [
    {
      id: 'seed-anita',
      name: 'Anita Kumar',
      email: 'anita@example.com',
      phone: '9876543210',
      blood_group: 'O+',
      location: 'Chennai',
      notes: 'Weekends only',
      password: hashPassword('demo123')
    },
    {
      id: 'seed-rahul',
      name: 'Rahul Singh',
      email: 'rahul@example.com',
      phone: '9123456780',
      blood_group: 'A-',
      location: 'Bengaluru',
      notes: '',
      password: hashPassword('demo123')
    }
  ]

  const seedRequests = [
    {
      id: 'seed-request-1',
      user_id: 'seed-anita',
      patient_name: 'K. Prakash',
      hospital: 'Apollo',
      location: 'Chennai',
      blood_group: 'O+',
      date_needed: new Date().toISOString().slice(0, 10),
      urgency: 'High',
      contact: { name: 'Ward Desk', phone: '044-123456', email: '' }
    }
  ]

  if (storageMode === 'mongo') {
    const userCount = await User.countDocuments()
    if (userCount === 0) {
      await User.insertMany(seedUsers.map((user) => ({ ...user })))
    }

    const requestCount = await Request.countDocuments()
    if (requestCount === 0) {
      await Request.insertMany(seedRequests.map((request) => ({ ...request })))
    }
  } else {
    readFileStore()
    if (!fileStore.users.length) {
      fileStore.users = seedUsers
      fileStore.requests = seedRequests
      persistFileStore()
    }
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, storageMode })
})

app.get('/api/users', async (req, res) => {
  const { blood_group, location } = req.query

  try {
    if (storageMode === 'mongo') {
      const query = {}
      if (blood_group) query.blood_group = blood_group
      if (location) query.location = { $regex: location, $options: 'i' }

      const users = await User.find(query).lean()
      return res.json(users.map(userToPublic))
    }

    readFileStore()
    const users = fileStore.users.filter((user) => {
      const matchBlood = !blood_group || user.blood_group === blood_group
      const matchLocation = !location || user.location.toLowerCase().includes(String(location).toLowerCase())
      return matchBlood && matchLocation
    })
    return res.json(users.map(userToPublic))
  } catch (error) {
    return res.status(500).json({ message: error.message })
  }
})

app.post('/api/auth/register', async (req, res) => {
  const { name, email, phone, blood_group, location, notes, password } = req.body

  if (!name || !email || !phone || !blood_group || !location || !password) {
    return res.status(400).json({ message: 'Please fill all required fields.' })
  }

  try {
    if (storageMode === 'mongo') {
      const existing = await User.findOne({ email })
      if (existing) {
        return res.status(409).json({ message: 'Email already registered.' })
      }

      const user = await User.create({
        name,
        email,
        phone,
        blood_group,
        location,
        notes: notes || '',
        password: hashPassword(password)
      })

      return res.status(201).json({ user: userToPublic(user) })
    }

    readFileStore()
    const existing = fileStore.users.find((user) => user.email.toLowerCase() === String(email).toLowerCase())
    if (existing) {
      return res.status(409).json({ message: 'Email already registered.' })
    }

    const user = {
      id: `user-${Date.now()}`,
      name,
      email,
      phone,
      blood_group,
      location,
      notes: notes || '',
      password: hashPassword(password)
    }

    fileStore.users.push(user)
    persistFileStore()
    return res.status(201).json({ user: userToPublic(user) })
  } catch (error) {
    return res.status(500).json({ message: error.message })
  }
})

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' })
  }

  try {
    if (storageMode === 'mongo') {
      const user = await User.findOne({ email }).lean()
      if (!user || user.password !== hashPassword(password)) {
        return res.status(401).json({ message: 'Invalid email or password.' })
      }

      return res.json({ user: userToPublic(user) })
    }

    readFileStore()
    const user = fileStore.users.find((item) => item.email.toLowerCase() === String(email).toLowerCase())
    if (!user || user.password !== hashPassword(password)) {
      return res.status(401).json({ message: 'Invalid email or password.' })
    }

    return res.json({ user: userToPublic(user) })
  } catch (error) {
    return res.status(500).json({ message: error.message })
  }
})

app.get('/api/requests', async (req, res) => {
  const { blood_group, location } = req.query

  try {
    if (storageMode === 'mongo') {
      const query = {}
      if (blood_group) query.blood_group = blood_group
      if (location) query.location = { $regex: location, $options: 'i' }

      const requests = await Request.find(query).lean()
      return res.json(requests.map(requestToPublic))
    }

    readFileStore()
    const requests = fileStore.requests.filter((request) => {
      const matchBlood = !blood_group || request.blood_group === blood_group
      const matchLocation = !location || request.location.toLowerCase().includes(String(location).toLowerCase())
      return matchBlood && matchLocation
    })
    return res.json(requests.map(requestToPublic))
  } catch (error) {
    return res.status(500).json({ message: error.message })
  }
})

app.post('/api/requests', async (req, res) => {
  const { user_id, patient_name, hospital, location, blood_group, date_needed, urgency, contact } = req.body

  if (!user_id || !patient_name || !hospital || !location || !blood_group || !date_needed) {
    return res.status(400).json({ message: 'Please fill all required request details.' })
  }

  try {
    const newRequest = {
      id: `request-${Date.now()}`,
      user_id,
      patient_name,
      hospital,
      location,
      blood_group,
      date_needed,
      urgency: urgency || 'Normal',
      contact: contact || { name: '', phone: '', email: '' }
    }

    if (storageMode === 'mongo') {
      const created = await Request.create(newRequest)
      return res.status(201).json({ request: requestToPublic(created) })
    }

    fileStore.requests.unshift(newRequest)
    persistFileStore()
    return res.status(201).json({ request: requestToPublic(newRequest) })
  } catch (error) {
    return res.status(500).json({ message: error.message })
  }
})

app.delete('/api/requests/:id', async (req, res) => {
  const { id } = req.params

  try {
    if (storageMode === 'mongo') {
      const deleted = await Request.findByIdAndDelete(id)
      if (!deleted) {
        return res.status(404).json({ message: 'Request not found.' })
      }
      return res.json({ ok: true })
    }

    readFileStore()
    fileStore.requests = fileStore.requests.filter((request) => request.id !== id)
    persistFileStore()
    return res.json({ ok: true })
  } catch (error) {
    return res.status(500).json({ message: error.message })
  }
})

async function startServer() {
  await connectDatabase()
  await seedData()
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`)
  })
}

startServer()
