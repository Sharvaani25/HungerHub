import { useEffect, useContext, useRef } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { StoreContext } from '../../Context/StoreContext'

const OAuthCallback = () => {
    const [searchParams] = useSearchParams()
    const navigate = useNavigate()
    const { url, setToken, setRole, fetchMyVendor, flashAuth, triggerAuthAnim } = useContext(StoreContext)
    const processedToken = useRef(null)
    const token = searchParams.get('token')
    const isNewVendor = searchParams.get('newVendor') === '1'

    useEffect(() => {
        if (token) {
            if (processedToken.current === token) return
            processedToken.current = token
            try {
                if (typeof window !== 'undefined' && window.localStorage && typeof window.localStorage.setItem === 'function') {
                    window.localStorage.setItem('token', token)
                }
            } catch (e) {
                console.error('Failed to set token in localStorage', e)
            }

            // fetch profile to retrieve role and myVendor info
            (async () => {
                try {
                    setToken(token) // set once before fetching
                    // fetch profile
                    const resp = await fetch(url + '/api/user/me', { headers: { Authorization: `Bearer ${token}` } })
                    if (!resp.ok) throw new Error(`Profile request failed (${resp.status})`)
                    const data = await resp.json()
                    if (data && data.success && data.data) {
                        const roleFromServer = data.data.role
                        if (roleFromServer) {
                            setRole(roleFromServer)
                            try { if (window.localStorage && typeof window.localStorage.setItem === 'function') window.localStorage.setItem('role', roleFromServer) } catch (error) { console.warn('Failed to store role', error) }
                        }
                        // show role-aware message
                        if (flashAuth) flashAuth('success', `Signed in with Google as ${roleFromServer || 'user'}`)
                        if (triggerAuthAnim) triggerAuthAnim('pulse')
                    }
                    // fetch vendor info for vendor users
                    try { await fetchMyVendor(token) } catch (error) { console.error('Failed to load vendor profile after OAuth', error) }
                } catch (e) {
                    console.warn('Failed to fetch profile after OAuth', e)
                }

                // give the flash a moment to be visible, then role-aware redirects
                await new Promise(r => setTimeout(r, 900))
                // role-aware redirects
                const roleNow = (window.localStorage && window.localStorage.getItem && window.localStorage.getItem('role')) || ''
                if (isNewVendor) {
                    navigate('/vendor/create', { replace: true })
                    return
                }
                if (roleNow === 'vendor') {
                    navigate('/vendor/products', { replace: true })
                    return
                }
                if (roleNow === 'delivery') {
                    navigate('/delivery', { replace: true })
                    return
                }

                // default
                navigate('/', { replace: true })
            })()
        } else {
            navigate('/', { replace: true })
        }
    }, [token, isNewVendor, url, setToken, setRole, fetchMyVendor, flashAuth, triggerAuthAnim, navigate])

    return (
        <div style={{padding:20}}>Processing sign-in... Redirecting...</div>
    )
}

export default OAuthCallback
