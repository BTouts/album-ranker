import { supabase } from "../services/supabaseClient"
import { useState } from "react"

export default function LoginForm({ onLogin }: { onLogin: (user:any)=>void }) {
  const [email,setEmail] = useState("")
  const [password,setPassword] = useState("")

  async function handleLogin() {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if(error) return alert(error.message)
    onLogin(data.user)
  }

  return (
    <div>
      <input placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
      <input type="password" placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)} />
      <button onClick={handleLogin}>Login</button>
    </div>
  )
}