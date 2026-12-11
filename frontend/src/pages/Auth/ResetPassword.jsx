import { useState, useEffect, useContext } from 'react'
import axios from 'axios'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { StoreContext } from '../../Context/StoreContext'
import './Signup.css'

const ResetPassword = () => {
  const { url } = useContext(StoreContext)
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [stage, setStage] = useState('request') // 'request' or 'reset' or 'done'
  const [message, setMessage] = useState('')

  useEffect(()=>{
    const t = searchParams.get('token')
    const e = searchParams.get('email')
    if (t && e) {
      setToken(t)
      setEmail(decodeURIComponent(e))
      setStage('reset')
    }
  }, [searchParams])

  const requestReset = async (e) => {
    e.preventDefault()
    try{
      const resp = await axios.post(url + '/api/user/forgot-password', { email })
      if (resp.data && resp.data.success) {
        setMessage('Reset link generated. For development the link is shown below.')
        setStage('done')
        // if backend returned resetLink, show it so devs can open it
        if (resp.data.resetLink) {
          setMessage(resp.data.resetLink)
        }
      } else {
        setMessage(resp.data.message || 'Failed to generate reset link')
      }
    } catch(e) {
      console.error(e)
      setMessage('Request failed')
    }
  }

  const doReset = async (e) => {
    e.preventDefault()
    try{
      const resp = await axios.post(url + '/api/user/reset-password', { email, token, newPassword })
      if (resp.data && resp.data.success) {
        setMessage('Password reset successful. Please login with your new password.')
        setStage('done')
        setTimeout(()=>navigate('/'), 1500)
      } else {
        setMessage(resp.data.message || 'Reset failed')
      }
    } catch(e) {
      console.error(e)
      setMessage('Reset failed')
    }
  }

  return (
    <div className='signup-page'>
      <div className='signup-card'>
        <h2>Reset password</h2>
        {stage === 'request' && (
          <form onSubmit={requestReset} className='signup-form'>
            <input placeholder='Your email' value={email} onChange={e=>setEmail(e.target.value)} required />
            <div className='signup-cta'>
              <button type='submit' style={{padding:'10px 14px', background:'var(--brand-color)', color:'#fff', border:'none', borderRadius:8}}>Send reset link</button>
            </div>
          </form>
        )}
        {stage === 'reset' && (
          <form onSubmit={doReset} className='signup-form'>
            <div style={{marginBottom:8}}>Resetting for <b>{email}</b></div>
            <input placeholder='New password' value={newPassword} onChange={e=>setNewPassword(e.target.value)} type='password' required />
            <div className='signup-cta'>
              <button type='submit' style={{padding:'10px 14px', background:'var(--brand-color)', color:'#fff', border:'none', borderRadius:8}}>Set new password</button>
            </div>
          </form>
        )}
        {stage === 'done' && (
          <div>
            <div style={{marginBottom:8}}>{message}</div>
            {message && message.indexOf && message.indexOf('http') === 0 && (
              <div>
                <a href={message} target='_blank' rel='noreferrer'>Open reset link</a>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default ResetPassword
