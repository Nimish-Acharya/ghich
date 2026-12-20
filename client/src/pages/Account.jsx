import {useEffect,useState} from 'react';
import {useAuth} from '../context/AuthContext';
import api from '../services/api';
import {Check,UserCircle} from 'lucide-react';

const empty={cuisines:[],placeTypes:[],dietaryPreferences:[],neighborhoods:[],otherPreferences:[]};
const placeTypes=[
  ['restaurant','Restaurants'],['cafe','Cafes'],['bar','Bars and pubs'],
  ['bakery','Bakeries'],['street-food','Street food'],['hotel','Hotels'],
  ['local','Local eateries'],['other','Other']
];
const listFields=[
  ['cuisines','Favorite cuisines and food categories','e.g. Newari, momo, Nepali'],
  ['dietaryPreferences','Dietary preferences or restrictions','e.g. vegetarian, vegan, gluten-free'],
  ['neighborhoods','Preferred neighborhoods','e.g. Patan, Thamel, Boudha'],
  ['otherPreferences','Other preferences','Add any other food or dining preferences']
];
const parseList=value=>value.split(',').map(item=>item.trim()).filter(Boolean);

export default function Account() {
  const {user}=useAuth();
  const [preferences,setPreferences]=useState(empty);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [passwordForm,setPasswordForm]=useState({currentPassword:'',newPassword:'',confirmPassword:''});
  const [passwordError,setPasswordError]=useState('');
  const [passwordMessage,setPasswordMessage]=useState('');
  const [passwordSaving,setPasswordSaving]=useState(false);

  useEffect(()=>{
    api.get('/account/preferences')
      .then(({data})=>setPreferences({...empty,...data.data}))
      .catch(()=>setError('Could not load your preferences. Please refresh and try again.'))
      .finally(()=>setLoading(false));
  },[]);

  const updateList=(field,value)=>setPreferences(current=>({...current,[field]:parseList(value)}));
  const togglePlaceType=type=>setPreferences(current=>({
    ...current,
    placeTypes:current.placeTypes.includes(type)
      ?current.placeTypes.filter(item=>item!==type)
      :[...current.placeTypes,type]
  }));
  const save=async event=>{
    event.preventDefault();setSaving(true);setError('');setMessage('');
    try {
      const {data}=await api.put('/account/preferences',preferences);
      setPreferences({...empty,...data.data});
      setMessage('Your preferences have been saved.');
    } catch(err) {
      setError(err.response?.data?.message||'Could not save your preferences. Please try again.');
    } finally {setSaving(false);}
  };
  const changePassword=async event=>{
    event.preventDefault();setPasswordError('');setPasswordMessage('');
    if(passwordForm.newPassword!==passwordForm.confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    setPasswordSaving(true);
    try {
      const {data}=await api.patch('/auth/password',{
        currentPassword:passwordForm.currentPassword,
        newPassword:passwordForm.newPassword
      });
      setPasswordForm({currentPassword:'',newPassword:'',confirmPassword:''});
      setPasswordMessage(data.message||'Password changed successfully.');
    } catch(err) {
      setPasswordError(err.response?.data?.message||'Could not change your password. Please try again.');
    } finally {setPasswordSaving(false);}
  };

  return <div className="page-wrap account-wrap">
    <div className="page-heading"><span className="overline">YOUR ACCOUNT</span><h1>Account <em>preferences.</em></h1><p>Manage your profile and tell us what kinds of places you enjoy.</p></div>
    <section className="account-profile">
      <div className="account-avatar"><UserCircle size={23}/></div>
      <div><span className="section-kicker">PROFILE</span><h2>{user?.name}</h2><p>{user?.email}</p></div>
    </section>
    <form className="account-form" onSubmit={save}>
      <div className="account-form-heading"><span className="section-kicker">PERSONALIZE YOUR GUIDE</span><h2>Food and place preferences</h2><p>These details are saved privately to your account and can be changed at any time.</p></div>
      {loading?<div className="loading">Loading preferences…</div>:<>
        {listFields.map(([field,label,placeholder])=><label className="account-field" key={field}>{label}<input value={preferences[field].join(', ')} onChange={event=>updateList(field,event.target.value)} placeholder={placeholder}/><small>Separate multiple entries with commas.</small></label>)}
        <fieldset className="preference-types"><legend>Preferred establishment types</legend><div className="preference-type-grid">{placeTypes.map(([value,label])=><label key={value}><input type="checkbox" checked={preferences.placeTypes.includes(value)} onChange={()=>togglePlaceType(value)}/><span>{label}</span></label>)}</div></fieldset>
        {error&&<p className="form-error" role="alert">{error}</p>}
        {message&&<p className="form-message" role="status">{message}</p>}
        <button className="button-primary account-save" disabled={saving}><Check size={16}/>{saving?'Saving…':'Save preferences'}</button>
      </>}
    </form>
    <section className="account-form password-section">
      <div className="account-form-heading"><span className="section-kicker">ACCOUNT SECURITY</span><h2>Change password</h2><p>Confirm your current password to set a new one. The change is saved immediately.</p></div>
      <form className="password-form" onSubmit={changePassword}>
        <label className="account-field">Current password<input type="password" autoComplete="current-password" required value={passwordForm.currentPassword} onChange={event=>setPasswordForm(current=>({...current,currentPassword:event.target.value}))}/></label>
        <label className="account-field">New password<input type="password" autoComplete="new-password" minLength="8" maxLength="128" required value={passwordForm.newPassword} onChange={event=>setPasswordForm(current=>({...current,newPassword:event.target.value}))}/><small>Use at least 8 characters.</small></label>
        <label className="account-field">Confirm new password<input type="password" autoComplete="new-password" minLength="8" maxLength="128" required value={passwordForm.confirmPassword} onChange={event=>setPasswordForm(current=>({...current,confirmPassword:event.target.value}))}/></label>
        {passwordError&&<p className="form-error" role="alert">{passwordError}</p>}
        {passwordMessage&&<p className="form-message" role="status">{passwordMessage}</p>}
        <button className="button-primary account-save" disabled={passwordSaving}>{passwordSaving?'Updating…':'Update password'}</button>
      </form>
    </section>
  </div>;
}
