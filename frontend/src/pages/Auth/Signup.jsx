import { useState, useContext, useEffect } from 'react'
import { StoreContext } from '../../Context/StoreContext'
import axios from 'axios'
import { useNavigate, useLocation } from 'react-router-dom'
import './Signup.css'
import { ROLES } from '../../constants/roles'

const Signup = () => {
    const { url, setToken, setRole, loadCartData, flashAuth, triggerAuthAnim } = useContext(StoreContext)
    const [name, setName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [role, setLocalRole] = useState('')
    const location = useLocation()
    const [conflictSession, setConflictSession] = useState(null)

    useEffect(()=>{
        const params = new URLSearchParams(location.search)
    const r = params.get('role')
    if (r) setLocalRole(r)
        // detect an existing session in localStorage that conflicts with requested role
        try {
            const storedRole = window.localStorage && window.localStorage.getItem && window.localStorage.getItem('role')
            const storedToken = window.localStorage && window.localStorage.getItem && window.localStorage.getItem('token')
            if (storedToken && storedRole && r && storedRole !== r) {
                setConflictSession({ role: storedRole, tokenExists: true })
            }
        } catch (e) {
            // ignore
        }
    }, [location.search])
    const navigate = useNavigate()

    const onSignup = async (e) => {
        e.preventDefault()
        if (!role) { alert('Please select a role before creating an account'); return }
        try {
            const resp = await axios.post(url + '/api/user/register', { name, email, password, role })
            if (resp.data && resp.data.success) {
                setToken(resp.data.token)
                if (resp.data.role) setRole(resp.data.role)
                try { if (window.localStorage && typeof window.localStorage.setItem === 'function') { window.localStorage.setItem('token', resp.data.token); if (resp.data.role) window.localStorage.setItem('role', resp.data.role) } } catch (error) { console.warn('Failed to store session', error) }
                if (flashAuth) flashAuth('success', 'Account created and signed in')
                if (triggerAuthAnim) triggerAuthAnim('pulse')
                try { await loadCartData({ token: resp.data.token }) } catch (error) { console.error('Failed to load cart after signup', error) }
                if (resp.data.role === 'vendor') navigate('/vendor/products', { replace: true })
                else navigate('/', { replace: true })
            } else {
                alert(resp.data.message || 'Signup failed')
            }
        } catch (e) { console.error(e); alert('Signup failed') }
    }

    const onGoogle = () => {
        // display friendly label for the selected role
        if (!role) { alert('Please select a role before signing up with Google'); return }
        const sel = ROLES.find(r=>r.value === role)
        const label = sel ? sel.label : role
        const proceed = window.confirm(`You are about to sign up with Google as: ${label}\n\nProceed?`)
        if (!proceed) return
        const roleParam = `?role=${encodeURIComponent(role)}`
        window.location.href = url + '/api/user/auth/google' + roleParam
    }

    return (
        <div className='signup-page'>
            <div className='signup-card'>
                {conflictSession && (
                    <div style={{padding:12,background:'var(--brand-tint-1)',border:'1px solid rgba(255,214,214,0.6)',borderRadius:6,marginBottom:12}}>
                        <div style={{fontWeight:600,color:'var(--danger)'}}>You are currently signed in as <b>{conflictSession.role}</b>.</div>
                        <div style={{marginTop:6}}>To create or sign up as <b>{role || 'your selected role'}</b> you must first sign out of the current session.</div>
                        <div style={{marginTop:8}}>
                            <button style={{marginRight:8}} onClick={()=>{
                                try { window.localStorage.removeItem('token'); window.localStorage.removeItem('role'); } catch (error) { console.warn('Failed to clear stored session', error) }
                                if (setToken) setToken('')
                                if (setRole) setRole('user')
                                setConflictSession(null)
                            }}>Logout current session</button>
                        </div>
                    </div>
                )}

                <div className='signup-grid'>
                    <div>
                        <h2>Create account</h2>
                        <form onSubmit={onSignup} className='signup-form'>
                            <input placeholder='Full name' value={name} onChange={e=>setName(e.target.value)} required />
                            <input placeholder='Email' value={email} onChange={e=>setEmail(e.target.value)} type='email' required />
                            <input placeholder='Password' value={password} onChange={e=>setPassword(e.target.value)} type='password' required />
                            <select value={role} onChange={e=>setLocalRole(e.target.value)}>
                                <option value=''>Choose role</option>
                                {ROLES.map(r => (
                                    <option key={r.value} value={r.value}>{r.label}</option>
                                ))}
                            </select>
                            <div className='signup-cta'>
                                <button type='submit' style={{padding:'10px 14px', background:'var(--brand-color)', color:'#fff', border:'none', borderRadius:8}}>Create account</button>
                            </div>
                        </form>
                    </div>

                    <div className='signup-aside'>
                        <h3>Or sign up with</h3>

                        <div style={{marginTop:12, display:'flex', gap:8, alignItems:'center'}}>
                            <select value={role} onChange={e=>setLocalRole(e.target.value)} style={{padding:8, borderRadius:6}}>
                                <option value=''>Choose role</option>
                                {ROLES.map(r => (
                                    <option key={r.value} value={r.value}>{r.label}</option>
                                ))}
                            </select>
                            <button className='google-signin responsive-google' onClick={onGoogle} disabled={!role} style={{opacity: role ? 1 : 0.6}}>
                                <svg width="18" height="18" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
                                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.72 1.22 9.22 3.22l6.9-6.9C35.37 2.12 30.99 0.5 24 0.5 14.98 0.5 7.12 5.6 3.44 13.47l7.98 6.2C13.62 13 18.42 9.5 24 9.5z"/>
                                    <path fill="#34A853" d="M46.5 24c0-1.6-.14-2.8-.44-4.02H24v8.02h12.8c-.56 3.02-2.6 5.6-5.5 7.34l8.38 6.48C44.24 36.02 46.5 30.5 46.5 24z"/>
                                    <path fill="#4A90E2" d="M11.42 28.67A14.4 14.4 0 0 1 10.2 24c0-1.6.28-3.1.82-4.52l-7.98-6.2C0.6 15.87 0 19.86 0 24s.6 8.13 3.04 11.72l8.38-6.05z"/>
                                    <path fill="#FBBC05" d="M24 46.5c6.99 0 12.37-2.62 16.68-7.08l-8.38-6.48c-2.42 1.62-5.5 2.6-8.3 2.6-5.58 0-10.38-3.5-12.76-8.68l-7.98 6.2C7.12 42.4 14.98 46.5 24 46.5z"/>
                                </svg>
                                <span>Sign up with Google</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default Signup
