import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { createRequest, deleteRequest, fetchRequests, fetchUsers, healthCheck, loginUser, registerUser } from './api'

const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']

function App() {
  const [view, setView] = useState('home')
  const [users, setUsers] = useState([])
  const [requests, setRequests] = useState([])
  const [currentUser, setCurrentUser] = useState(null)
  const [quickResults, setQuickResults] = useState([])
  const [quickFeedback, setQuickFeedback] = useState('')
  const [registerMsg, setRegisterMsg] = useState(null)
  const [loginMsg, setLoginMsg] = useState(null)
  const [requestMsg, setRequestMsg] = useState(null)
  const [donorSearchResults, setDonorSearchResults] = useState(users)
  const [requestFilter, setRequestFilter] = useState('')

  useEffect(() => {
    async function loadData() {
      try {
        const [usersData, requestsData] = await Promise.all([fetchUsers(), fetchRequests()])
        setUsers(usersData)
        setRequests(requestsData)
        setDonorSearchResults(usersData)
      } catch (error) {
        setQuickFeedback(error.message)
      }
    }

    loadData()
  }, [])

  useEffect(() => {
    setDonorSearchResults(users)
  }, [users])

  const filteredRequests = useMemo(
    () =>
      requests.filter(
        (request) => !requestFilter || request.blood_group === requestFilter
      ),
    [requestFilter, requests]
  )

  const myRequests = useMemo(
    () =>
      currentUser ? requests.filter((request) => request.user_id === currentUser.id) : [],
    [currentUser, requests]
  )

  const profile = useMemo(
    () => users.find((user) => currentUser?.id === user.id) || null,
    [currentUser, users]
  )

  function showView(nextView) {
    setView(nextView)
    setQuickFeedback('')
    setRegisterMsg(null)
    setLoginMsg(null)
    setRequestMsg(null)
    if (nextView === 'donors') {
      setDonorSearchResults(users)
    }
  }

  function handleLogout() {
    setCurrentUser(null)
    showView('home')
  }

  async function onQuickSearch(event) {
    event.preventDefault()
    const formData = new FormData(event.target)
    const group = formData.get('blood_group')
    const city = (formData.get('location') || '').toString().trim()

    try {
      const results = await fetchUsers({ blood_group: group || '', location: city || '' })
      setQuickResults(results)
      if (!results.length) {
        setQuickFeedback('No donors found. Try a different city or register now.')
      } else {
        setQuickFeedback(`${results.length} donor(s) found.`)
      }
    } catch (error) {
      setQuickFeedback(error.message)
    }
  }

  async function onRegister(event) {
    event.preventDefault()
    const formData = new FormData(event.target)
    const payload = {
      name: (formData.get('name') || '').toString().trim(),
      email: (formData.get('email') || '').toString().trim().toLowerCase(),
      phone: (formData.get('phone') || '').toString().trim(),
      blood_group: formData.get('blood_group'),
      location: (formData.get('location') || '').toString().trim(),
      notes: (formData.get('notes') || '').toString().trim(),
      password: (formData.get('password') || '').toString()
    }

    try {
      const response = await registerUser(payload)
      setUsers((current) => [...current, response.user])
      setCurrentUser(response.user)
      setRegisterMsg({ type: 'success', text: 'Account created! You are now logged in.' })
      event.target.reset()
      setTimeout(() => showView('dashboard'), 600)
    } catch (error) {
      setRegisterMsg({ type: 'danger', text: error.message })
    }
  }

  async function onLogin(event) {
    event.preventDefault()
    const formData = new FormData(event.target)
    const payload = {
      email: (formData.get('email') || '').toString().trim().toLowerCase(),
      password: (formData.get('password') || '').toString()
    }

    try {
      const response = await loginUser(payload)
      setCurrentUser(response.user)
      setLoginMsg({ type: 'success', text: `Welcome back, ${response.user.name}!` })
      event.target.reset()
      setTimeout(() => showView('dashboard'), 500)
    } catch (error) {
      setLoginMsg({ type: 'danger', text: error.message })
    }
  }

  async function onDonorSearch(event) {
    event.preventDefault()
    const formData = new FormData(event.target)
    const group = formData.get('blood_group')
    const city = (formData.get('location') || '').toString().trim()

    try {
      const results = await fetchUsers({ blood_group: group || '', location: city || '' })
      setDonorSearchResults(results)
    } catch (error) {
      setDonorSearchResults([])
      setRequestMsg({ type: 'danger', text: error.message })
    }
  }

  async function onPostRequest(event) {
    event.preventDefault()
    if (!currentUser) {
      setRequestMsg({ type: 'warning', text: 'Please login to post a request.' })
      return
    }

    const formData = new FormData(event.target)
    const payload = {
      user_id: currentUser.id,
      patient_name: (formData.get('patient_name') || '').toString().trim(),
      hospital: (formData.get('hospital') || '').toString().trim(),
      location: (formData.get('location') || '').toString().trim(),
      blood_group: formData.get('blood_group'),
      date_needed: formData.get('date_needed'),
      urgency: formData.get('urgency') || 'Normal',
      contact: {
        name: currentUser.name,
        phone: profile?.phone || '',
        email: currentUser.email
      }
    }

    try {
      const response = await createRequest(payload)
      setRequests((current) => [response.request, ...current])
      setRequestMsg({ type: 'success', text: 'Request posted.' })
      event.target.reset()
    } catch (error) {
      setRequestMsg({ type: 'danger', text: error.message })
    }
  }

  function onFilterChange(event) {
    setRequestFilter(event.target.value)
  }

  async function removeRequest(requestId) {
    if (!window.confirm('Remove this request?')) {
      return
    }

    try {
      await deleteRequest(requestId)
      setRequests((current) => current.filter((request) => request.id !== requestId))
    } catch (error) {
      setRequestMsg({ type: 'danger', text: error.message })
    }
  }

  return (
    <div className="app-shell">
      <nav className="navbar navbar-expand-lg bg-white sticky-top">
        <div className="container">
          <a
            className="navbar-brand fw-bold"
            href="#"
            onClick={(event) => {
              event.preventDefault()
              showView('home')
            }}
          >
            🩸 Blood Bank Connect
          </a>
          <button
            className="navbar-toggler"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#navMenu"
            aria-controls="navMenu"
            aria-expanded="false"
            aria-label="Toggle navigation"
          >
            <span className="navbar-toggler-icon" />
          </button>
          <div className="collapse navbar-collapse" id="navMenu">
            <ul className="navbar-nav ms-auto mb-2 mb-lg-0 align-items-lg-center gap-lg-3">
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link btn btn-link p-0 ${view === 'home' ? 'active' : ''}`}
                  onClick={() => showView('home')}
                >
                  Home
                </button>
              </li>
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link btn btn-link p-0 ${view === 'donors' ? 'active' : ''}`}
                  onClick={() => showView('donors')}
                >
                  Find Donors
                </button>
              </li>
              <li className="nav-item">
                <button
                  type="button"
                  className={`nav-link btn btn-link p-0 ${view === 'requests' ? 'active' : ''}`}
                  onClick={() => showView('requests')}
                >
                  Requests
                </button>
              </li>
              {!currentUser && (
                <>
                  <li className="nav-item">
                    <button
                      type="button"
                      className={`nav-link btn btn-link p-0 ${view === 'register' ? 'active' : ''}`}
                      onClick={() => showView('register')}
                    >
                      Register
                    </button>
                  </li>
                  <li className="nav-item">
                    <button
                      type="button"
                      className={`nav-link btn btn-link p-0 ${view === 'login' ? 'active' : ''}`}
                      onClick={() => showView('login')}
                    >
                      Login
                    </button>
                  </li>
                </>
              )}
              {currentUser && (
                <li className="nav-item dropdown">
                  <button
                    className="nav-link dropdown-toggle btn btn-link p-0"
                    type="button"
                    data-bs-toggle="dropdown"
                    aria-expanded="false"
                  >
                    Account
                  </button>
                  <ul className="dropdown-menu dropdown-menu-end">
                    <li>
                      <h6 className="dropdown-header">Welcome {currentUser.name}</h6>
                    </li>
                    <li>
                      <button
                        type="button"
                        className="dropdown-item"
                        onClick={() => showView('dashboard')}
                      >
                        Dashboard
                      </button>
                    </li>
                    <li>
                      <hr className="dropdown-divider" />
                    </li>
                    <li>
                      <button type="button" className="dropdown-item" onClick={handleLogout}>
                        Logout
                      </button>
                    </li>
                  </ul>
                </li>
              )}
            </ul>
          </div>
        </div>
      </nav>

      <main className="container py-5">
        <section className={`hero py-5 ${view !== 'home' ? 'd-none' : ''}`}>
          <div className="row align-items-center g-4">
            <div className="col-lg-6">
              <span className="badge bb-badge mb-3">Community Blood Support</span>
              <h1 className="display-5 fw-extrabold">Find a donor. Save a life.</h1>
              <p className="lead text-secondary" style={{ maxWidth: 500, color: 'black', textColor: 'black' }}>
                A simple portal for donors and recipients to connect quickly by blood group and location.
              </p>
              <div className="d-flex gap-3 flex-wrap">
                <button type="button" className="btn bb-btn btn-lg text-white" onClick={() => showView('register')}>
                  Become a Donor
                </button>
                <button type="button" className="btn btn-outline-dark btn-lg" onClick={() => showView('donors')}>
                  Find Donors
                </button>
              </div>
              <ul className="feature-list">
                <li>Fast donor matching by blood group and city</li>
                <li>Simple request posting for urgent support</li>
                <li>Friendly dashboard for ongoing care</li>
              </ul>
              <div className="hero-stats">
                <div className="hero-stat">
                  <strong>24/7</strong>
                  <span>Community help</span>
                </div>
                <div className="hero-stat">
                  <strong>100%</strong>
                  <span>Easy access</span>
                </div>
                <div className="hero-stat">
                  <strong>Fast</strong>
                  <span>Matching</span>
                </div>
              </div>
            </div>
            <div className="col-lg-6">
              <div className="card p-4 hero-panel">
                <h5 className="mb-3">Quick Search</h5>
                <form id="quickSearchForm" className="row g-3" onSubmit={onQuickSearch}>
                  <div className="col-md-6">
                    <label className="form-label required">Blood Group</label>
                    <select name="blood_group" className="form-select" required>
                      <option value="">Select…</option>
                      {bloodGroups.map((group) => (
                        <option key={group} value={group}>
                          {group}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">City / Area</label>
                    <input className="form-control" name="location" placeholder="e.g., Chennai" />
                  </div>
                  <div className="col-12 d-grid d-sm-flex gap-3">
                    <button className="btn bb-btn text-white" type="submit">
                      Search
                    </button>
                    <button type="button" className="btn btn-outline-secondary" onClick={() => showView('register')}>
                      Register as Donor
                    </button>
                  </div>
                </form>

                <div id="quickResults" className="mt-4">
                  {quickFeedback && <div className="alert alert-info">{quickFeedback}</div>}
                  {quickResults.length > 0 && (
                    <div className="table-responsive">
                      <table className="table align-middle">
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Blood Group</th>
                            <th>City</th>
                            <th>Phone</th>
                            <th>Email</th>
                            <th>Notes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {quickResults.map((user) => (
                            <tr key={user.id}>
                              <td className="fw-semibold">{user.name}</td>
                              <td>{user.blood_group}</td>
                              <td>{user.location}</td>
                              <td>
                                <a href={`tel:${user.phone}`}>{user.phone}</a>
                              </td>
                              <td>
                                <a href={`mailto:${user.email}`}>{user.email}</a>
                              </td>
                              <td>{user.notes || ''}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={`${view !== 'register' ? 'd-none' : ''}`}>
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="card p-4">
                <h3 className="mb-1">Donor Registration</h3>
                <p className="text-secondary mb-4">
                  Create your donor profile so recipients can reach you.
                </p>
                <form id="registerForm" className="row g-3" onSubmit={onRegister}>
                  <div className="col-md-6">
                    <label className="form-label required">Full Name</label>
                    <input className="form-control" name="name" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label required">Email</label>
                    <input type="email" className="form-control" name="email" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label required">Phone</label>
                    <input
                      className="form-control"
                      name="phone"
                      pattern="[0-9]{10}"
                      placeholder="10-digit number"
                      required
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label required">Blood Group</label>
                    <select className="form-select" name="blood_group" required>
                      <option value="">Select…</option>
                      {bloodGroups.map((group) => (
                        <option key={group} value={group}>
                          {group}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label required">City</label>
                    <input className="form-control" name="location" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label required">Password</label>
                    <input
                      type="password"
                      className="form-control"
                      name="password"
                      minLength={6}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Availability Notes</label>
                    <input className="form-control" name="notes" placeholder="e.g., Available weekends only" />
                  </div>
                  <div className="col-12 d-grid d-sm-flex gap-3">
                    <button className="btn bb-btn text-white" type="submit">
                      Create Account
                    </button>
                    <button type="button" className="btn btn-outline-secondary" onClick={() => showView('login')}>
                      I already have an account
                    </button>
                  </div>
                </form>
                {registerMsg && (
                  <div className={`alert alert-${registerMsg.type} mt-3`} role="alert">
                    {registerMsg.text}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className={`${view !== 'login' ? 'd-none' : ''}`}>
          <div className="row justify-content-center">
            <div className="col-md-6">
              <div className="card p-4">
                <h3 className="mb-1">Login</h3>
                <p className="text-secondary mb-4">Access your dashboard to post and manage requests.</p>
                <form id="loginForm" className="row g-3" onSubmit={onLogin}>
                  <div className="col-12">
                    <label className="form-label required">Email</label>
                    <input type="email" className="form-control" name="email" required />
                  </div>
                  <div className="col-12">
                    <label className="form-label required">Password</label>
                    <input type="password" className="form-control" name="password" required />
                  </div>
                  <div className="col-12 d-grid d-sm-flex gap-3">
                    <button className="btn bb-btn text-white" type="submit">
                      Login
                    </button>
                    <button type="button" className="btn btn-outline-secondary" onClick={() => showView('register')}>
                      Create an account
                    </button>
                  </div>
                </form>
                {loginMsg && (
                  <div className={`alert alert-${loginMsg.type} mt-3`} role="alert">
                    {loginMsg.text}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className={`${view !== 'donors' ? 'd-none' : ''}`}>
          <div className="card p-4">
            <div className="d-flex flex-wrap align-items-end gap-3 mb-3">
              <div>
                <h3 className="mb-1">Find Donors</h3>
                <p className="text-secondary mb-0">Search by blood group and city.</p>
              </div>
            </div>
            <form id="donorSearchForm" className="row g-3 mb-3" onSubmit={onDonorSearch}>
              <div className="col-md-3">
                <label className="form-label">Blood Group</label>
                <select className="form-select" name="blood_group">
                  <option value="">Any</option>
                  {bloodGroups.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-3">
                <label className="form-label">City</label>
                <input className="form-control" name="location" placeholder="e.g., Coimbatore" />
              </div>
              <div className="col-md-3 align-self-end d-grid d-sm-block">
                <button className="btn bb-btn text-white" type="submit">
                  Search
                </button>
              </div>
            </form>
            <div className="table-responsive">
              <table className="table align-middle" id="donorTable">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Blood Group</th>
                    <th>City</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {donorSearchResults.map((user) => (
                    <tr key={user.id}>
                      <td className="fw-semibold">{user.name}</td>
                      <td>{user.blood_group}</td>
                      <td>{user.location}</td>
                      <td>
                        <a href={`tel:${user.phone}`}>{user.phone}</a>
                      </td>
                      <td>
                        <a href={`mailto:${user.email}`}>{user.email}</a>
                      </td>
                      <td>{user.notes || ''}</td>
                    </tr>
                  ))}
                  {!donorSearchResults.length && (
                    <tr>
                      <td colSpan={6} className="text-center text-secondary py-4">
                        No donors found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className={`${view !== 'requests' ? 'd-none' : ''}`}>
          <div className="row g-4">
            <div className="col-lg-6">
              <div className="card p-4 h-100">
                <h3 className="mb-1">Post a Blood Request</h3>
                <p className="text-secondary">You must be logged in to post.</p>
                <form id="requestForm" className="row g-3" onSubmit={onPostRequest}>
                  <div className="col-md-6">
                    <label className="form-label required">Patient Name</label>
                    <input className="form-control" name="patient_name" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label required">Hospital</label>
                    <input className="form-control" name="hospital" required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label required">City</label>
                    <input className="form-control" name="location" required />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label required">Blood Group</label>
                    <select className="form-select" name="blood_group" required>
                      <option value="">Select…</option>
                      {bloodGroups.map((group) => (
                        <option key={group} value={group}>
                          {group}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label required">Date Needed</label>
                    <input type="date" className="form-control" name="date_needed" required />
                  </div>
                  <div className="col-12">
                    <label className="form-label">Urgency</label>
                    <select className="form-select" name="urgency">
                      <option>Normal</option>
                      <option>High</option>
                      <option>Critical</option>
                    </select>
                  </div>
                  <div className="col-12 d-grid d-sm-flex gap-3 align-items-center">
                    <button className="btn bb-btn text-white" type="submit">
                      Post Request
                    </button>
                    <span className="align-self-center small text-secondary">
                      Posting as {currentUser ? currentUser.name : 'Guest'}
                    </span>
                  </div>
                </form>
                {requestMsg && (
                  <div className={`alert alert-${requestMsg.type} mt-3`} role="alert">
                    {requestMsg.text}
                  </div>
                )}
              </div>
            </div>
            <div className="col-lg-6">
              <div className="card p-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <div>
                    <h3 className="mb-1">Active Requests</h3>
                    <p className="text-secondary mb-0">Contact the requester directly.</p>
                  </div>
                  <div className="input-group" style={{ maxWidth: 260 }}>
                    <span className="input-group-text">Filter</span>
                    <select
                      className="form-select"
                      value={requestFilter}
                      onChange={onFilterChange}
                    >
                      <option value="">All</option>
                      {bloodGroups.map((group) => (
                        <option key={group} value={group}>
                          {group}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="table-responsive">
                  <table className="table align-middle" id="requestTable">
                    <thead>
                      <tr>
                        <th>Patient</th>
                        <th>Blood Group</th>
                        <th>City</th>
                        <th>Hospital</th>
                        <th>Date</th>
                        <th>Urgency</th>
                        <th>Contact</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRequests.length > 0 ? (
                        filteredRequests.map((request) => (
                          <tr key={request.id}>
                            <td>{request.patient_name}</td>
                            <td className="fw-semibold">{request.blood_group}</td>
                            <td>{request.location}</td>
                            <td>{request.hospital}</td>
                            <td>{request.date_needed}</td>
                            <td>
                              <span
                                className={`badge ${
                                  request.urgency === 'Critical'
                                    ? 'text-bg-danger'
                                    : request.urgency === 'High'
                                    ? 'text-bg-warning'
                                    : 'text-bg-secondary'
                                }`}
                              >
                                {request.urgency}
                              </span>
                            </td>
                            <td>
                              {request.contact?.phone && (
                                <a href={`tel:${request.contact.phone}`} className="me-2">
                                  {request.contact.phone}
                                </a>
                              )}
                              {request.contact?.email && (
                                <a href={`mailto:${request.contact.email}`}>
                                  {request.contact.email}
                                </a>
                              )}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={7} className="text-center text-secondary py-4">
                            No requests yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={`${view !== 'dashboard' ? 'd-none' : ''}`}>
          <div className="row g-4">
            <div className="col-lg-4">
              <div className="card p-4 h-100">
                <h4 className="mb-3">Your Profile</h4>
                {profile ? (
                  <dl className="row mb-0">
                    {[
                      ['Name', profile.name],
                      ['Email', profile.email],
                      ['Phone', profile.phone],
                      ['Blood Group', profile.blood_group],
                      ['City', profile.location],
                      ['Notes', profile.notes || '-']
                    ].map(([label, value]) => (
                      <div key={label} className="row mb-2">
                        <dt className="col-5 text-secondary">{label}</dt>
                        <dd className="col-7">{value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <div className="text-secondary">Login required.</div>
                )}
              </div>
            </div>
            <div className="col-lg-8">
              <div className="card p-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h4 className="mb-0">Your Requests</h4>
                  <small className="text-secondary">Click a row to remove</small>
                </div>
                <div className="table-responsive">
                  <table className="table align-middle" id="myRequestTable">
                    <thead>
                      <tr>
                        <th>Patient</th>
                        <th>Blood Group</th>
                        <th>City</th>
                        <th>Hospital</th>
                        <th>Date</th>
                        <th>Urgency</th>
                      </tr>
                    </thead>
                    <tbody>
                      {profile ? (
                        myRequests.length > 0 ? (
                          myRequests.map((request) => (
                            <tr
                              key={request.id}
                              className="cursor-pointer"
                              onClick={() => removeRequest(request.id)}
                            >
                              <td>{request.patient_name}</td>
                              <td>{request.blood_group}</td>
                              <td>{request.location}</td>
                              <td>{request.hospital}</td>
                              <td>{request.date_needed}</td>
                              <td>{request.urgency}</td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={6} className="text-center text-secondary py-4">
                              No requests yet.
                            </td>
                          </tr>
                        )
                      ) : (
                        <tr>
                          <td colSpan={6} className="text-center text-secondary py-4">
                            Login required.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="container py-4 small text-center text-secondary">
        Data is now stored through the backend API and connected to MongoDB when available.
      </footer>
    </div>
  )
}

export default App
