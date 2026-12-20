import {useEffect,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {MapPin,Plus} from 'lucide-react';
import api from '../services/api';
import LocationPickerMap from '../components/LocationPickerMap';

const blank={name:'',description:'',type:'restaurant',customType:'',address:'',cuisines:'',tags:'',imageUrl:'',phone:'',website:'',latitude:'',longitude:'',categories:[]};
const types=[
  ['restaurant','Restaurant'],['cafe','Cafe'],['bar','Bar / pub'],['bakery','Bakery'],
  ['street-food','Street food'],['hotel','Hotel'],['local','Local eatery'],['other','Other']
];

export default function AddPlace() {
  const {slug}=useParams(),editing=Boolean(slug);
  const [form,setForm]=useState(blank),[categories,setCategories]=useState([]),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[created,setCreated]=useState(null),[locating,setLocating]=useState(false),[editingPlace,setEditingPlace]=useState(null),[loadingPlace,setLoadingPlace]=useState(editing);
  useEffect(()=>{
    let active=true;
    setError('');setMessage('');setCreated(null);setForm(blank);
    setEditingPlace(null);setLoadingPlace(editing);
    api.get('/categories').then(({data})=>{if(active)setCategories(data.data);}).catch(()=>{if(active)setError('Could not load categories. You can still add cuisines as text.');});
    if(editing) {
      api.get(`/places/${slug}`).then(({data})=>{
        if(!active)return;
        const place=data.data,coordinates=place.location?.coordinates;
        setEditingPlace(place);
        setForm({
          name:place.name||'',description:place.description||'',type:place.type||'restaurant',customType:place.customType||'',address:place.address||'',
          cuisines:(place.cuisines||[]).join(', '),tags:(place.tags||[]).join(', '),imageUrl:place.images?.[0]?.url||'',
          phone:place.contactInformation?.phone||'',website:place.contactInformation?.website||'',
          latitude:Array.isArray(coordinates)?String(coordinates[1]):'',
          longitude:Array.isArray(coordinates)?String(coordinates[0]):'',
          categories:(place.categories||[]).map(category=>String(category._id||category))
        });
      }).catch(()=>{if(active)setError('Could not load this place for editing.');})
        .finally(()=>{if(active)setLoadingPlace(false);});
    }
    return ()=>{active=false;};
  },[editing,slug]);
  const set=(key,value)=>setForm(current=>({...current,[key]:value}));
  const position=form.latitude!==''&&form.longitude!==''?[Number(form.latitude),Number(form.longitude)]:null;
  const selectPosition=([latitude,longitude])=>setForm(current=>({...current,latitude:latitude.toFixed(6),longitude:longitude.toFixed(6)}));
  const useCurrentLocation=()=>{
    setError('');
    if(!navigator.geolocation){setError('Location is not available in this browser. You can select a point on the map.');return;}
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({coords})=>{selectPosition([coords.latitude,coords.longitude]);setLocating(false);},err=>{
      const detail=err.code===1?'Location permission was denied. Allow location access or select a point on the map.':err.code===2?'Your location could not be determined. Try again or select a point on the map.':'Location request timed out. Try again or select a point on the map.';
      setError(detail);setLocating(false);
    },{enableHighAccuracy:true,timeout:10000,maximumAge:0});
  };
  const submit=async event=>{
    event.preventDefault();setError('');setMessage('');setCreated(null);
    if((form.latitude==='')!==(form.longitude==='')){setError('Enter both latitude and longitude, or choose a point on the map.');return;}
    setBusy(true);
    const body={
      name:form.name.trim(),description:form.description.trim(),type:form.type,
      customType:form.type==='other'?form.customType.trim():'',
      address:form.address.trim(),
      cuisines:form.cuisines.split(',').map(value=>value.trim()).filter(Boolean),
      tags:form.tags.split(',').map(value=>value.trim()).filter(Boolean),
      categories:form.categories,
      images:form.imageUrl.trim()?[{url:form.imageUrl.trim(),alt:form.name.trim()}]:[],
      contactInformation:{phone:form.phone.trim(),website:form.website.trim()}
    };
    if(form.latitude!==''&&form.longitude!=='')body.location={type:'Point',coordinates:[Number(form.longitude),Number(form.latitude)]};
    else if(editing)body.location=null;
    try {
      const {data}=editing
        ?await api.put(`/places/${editingPlace._id}`,body)
        :await api.post('/places',body);
      setCreated(data.data);
      if(editing)setMessage('Place updated successfully.');
      else {setMessage('Place added successfully. It is now available in the guide.');setForm(blank);}
    } catch(err) {setError(err.response?.data?.message||(editing?'Could not update this place. Please try again.':'Could not add this place. Please try again.'));}
    finally {setBusy(false);}
  };
  if(loadingPlace)return <div className="loading">Loading place…</div>;
  if(editing&&!editingPlace)return <div className="empty-state">{error||'This place could not be loaded.'}<p><Link to="/explore">Back to explore</Link></p></div>;
  return <div className="page-wrap">
    <div className="page-heading"><span className="overline">{editing?'UPDATE THE FOOD GUIDE':'GROW THE FOOD GUIDE'}</span><h1>{editing?'Edit this':'Add a'} <em>place.</em></h1><p>{editing?'Update the place details and save your changes.':'Share a restaurant, cafe, bakery, bar, street-food stall or another food-related find.'}</p></div>
    <div className="submission-layout">
      <form className="admin-form submission-form" onSubmit={submit}>
        <h2><Plus size={18}/> {editing?'Edit place details':'Place details'}</h2>
        <label>Place name<input required maxLength="120" value={form.name} onChange={event=>set('name',event.target.value)}/></label>
        <label>Address<input required maxLength="300" value={form.address} onChange={event=>set('address',event.target.value)} placeholder="Street, neighbourhood, city"/></label>
        <label>Description<textarea maxLength="2000" value={form.description} onChange={event=>set('description',event.target.value)}/></label>
        <label>Establishment type<select value={form.type} onChange={event=>setForm(current=>({...current,type:event.target.value,customType:event.target.value==='other'?current.customType:''}))}>{types.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        {form.type==='other'&&<label>Describe the establishment type<input required maxLength="80" value={form.customType} onChange={event=>set('customType',event.target.value)} placeholder="e.g. food truck, food court, dessert shop"/></label>}
        <label>Cuisines or food categories<input value={form.cuisines} onChange={event=>set('cuisines',event.target.value)} placeholder="Newari, momo (comma separated)"/></label>
        {categories.length>0&&<label>Directory categories<select multiple value={form.categories} onChange={event=>set('categories',Array.from(event.target.selectedOptions,option=>option.value))}>{categories.map(category=><option key={category._id} value={category._id}>{category.name}</option>)}</select><small className="field-hint">Use Ctrl/Cmd to select more than one.</small></label>}
        <label>Tags<input value={form.tags} onChange={event=>set('tags',event.target.value)} placeholder="Local favourite, brunch (comma separated)"/></label>
        <label>Image URL<input type="url" value={form.imageUrl} onChange={event=>set('imageUrl',event.target.value)} placeholder="https://…"/></label>
        <label>Phone<input type="tel" value={form.phone} onChange={event=>set('phone',event.target.value)}/></label>
        <label>Website<input type="url" value={form.website} onChange={event=>set('website',event.target.value)} placeholder="https://…"/></label>
        <div className="location-fields"><label>Latitude<input type="number" step="any" min="-90" max="90" value={form.latitude} onChange={event=>set('latitude',event.target.value)}/></label><label>Longitude<input type="number" step="any" min="-180" max="180" value={form.longitude} onChange={event=>set('longitude',event.target.value)}/></label></div>
        <button type="button" className="location-button" onClick={useCurrentLocation} disabled={locating}><MapPin size={16}/>{locating?'Finding your location…':'Use My Current Location'}</button>
        <p className="map-caption">Or select a point on the map. Click or drag the marker to adjust it.</p>
        <LocationPickerMap position={position} onSelect={selectPosition}/>
        {error&&<p className="form-error" role="alert">{error}</p>}
        {message&&<p className="form-message" role="status">{message} {created&&<Link to={`/places/${created.slug}`}>View place</Link>}</p>}
        <button className="button-primary" disabled={busy}>{busy?(editing?'Saving changes…':'Adding place…'):(editing?'Save changes':'Add a Place')}</button>
      </form>
    </div>
  </div>;
}
