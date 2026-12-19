import {createContext,useContext,useEffect,useState} from 'react'; import api from '../services/api';
const AuthContext=createContext(null);
export function AuthProvider({children}) {
 const [user,setUser]=useState(null),[loading,setLoading]=useState(true);
 useEffect(()=>{if(localStorage.getItem('mm_token')) api.get('/auth/me').then(r=>setUser(r.data.user)).catch(()=>localStorage.removeItem('mm_token')).finally(()=>setLoading(false));else setLoading(false);},[]);
 const login=async(payload)=>{const {data}=await api.post('/auth/login',payload);localStorage.setItem('mm_token',data.token);setUser(data.user);};
 const register=async(payload)=>{const {data}=await api.post('/auth/register',payload);localStorage.setItem('mm_token',data.token);setUser(data.user);};
 const logout=()=>{localStorage.removeItem('mm_token');setUser(null);};
 return <AuthContext.Provider value={{user,loading,login,register,logout}}>{children}</AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
