import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {MapPin,LocateFixed,RefreshCw,Shuffle} from 'lucide-react';
import api from '../services/api';
import PlaceCard from '../components/PlaceCard';
import LocationPickerMap from '../components/LocationPickerMap';

const types=[['restaurant','Restaurant'],['cafe','Cafe'],['bar','Bar / pub'],['bakery','Bakery'],['street-food','Street food'],['hotel','Hotel'],['local','Local eatery'],['other','Other']];

export default function Roulette() {
  const [categories,setCategories]=useState([]),[category,setCategory]=useState(''),[type,setType]=useState(''),[cuisine,setCuisine]=useState(''),[latitude,setLatitude]=useState(''),[longitude,setLongitude]=useState(''),[radius,setRadius]=useState('5');
  const [place,setPlace]=useState(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  useEffect(()=>{api.get('/categories').then(({data})=>setCategories(data.data)).catch(()=>setNotice('Categories could not be loaded; establishment type and cuisine filters are still available.'));},[]);
  const position=latitude!==''&&longitude!==''?[Number(latitude),Number(longitude)]:null;
  const selectPosition=([lat,lng])=>{setLatitude(lat.toFixed(6));setLongitude(lng.toFixed(6));};
  const useCurrentLocation=()=>{
    setError('');
    if(!navigator.geolocation){setError('Location is not available in this browser. Select a point on the map instead.');return;}
    navigator.geolocation.getCurrentPosition(({coords})=>selectPosition([coords.latitude,coords.longitude]),err=>{
      setError(err.code===1?'Location permission was denied. Select a point on the map instead.':err.code===2?'Your location could not be determined.':'Location request timed out.');
    },{enableHighAccuracy:true,timeout:10000,maximumAge:0});
  };
  const spin=async()=>{
    setLoading(true);setError('');setNotice('');
    const query=new URLSearchParams();
    if(category)query.set('category',category);
    if(type)query.set('type',type);
    if(cuisine.trim())query.set('cuisine',cuisine.trim());
    if(position){query.set('latitude',latitude);query.set('longitude',longitude);query.set('radius',radius);}
    if(place?._id)query.set('exclude',place._id);
    try{
      const {data}=await api.get(`/places/roulette?${query}`);
      if(!data.data){setPlace(null);setError('No places match those filters yet. Try a wider area or fewer filters.');}
      else setPlace(data.data);
    }catch(err){setError(err.response?.data?.message||'Could not spin the roulette. Please try again.');}
    finally{setLoading(false);}
  };
  return <div className="page-wrap roulette-wrap">
    <div className="page-heading"><span className="overline">A LITTLE HELP DECIDING</span><h1>Restaurant <em>Roulette.</em></h1><p>Let the food guide choose your next good meal. Location is optional.</p></div>
    <section className="roulette-panel">
      <div className="roulette-heading"><span className="roulette-icon"><Shuffle size={22}/></span><div><h2>Where to next?</h2><p>Choose any filters you like, then spin.</p></div></div>
      <div className="roulette-filters">
        <label>Directory category<select value={category} onChange={event=>setCategory(event.target.value)}><option value="">Any category</option>{categories.map(item=><option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
        <label>Establishment type<select value={type} onChange={event=>setType(event.target.value)}><option value="">Any type</option>{types.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label>Cuisine<input value={cuisine} onChange={event=>setCuisine(event.target.value)} placeholder="e.g. Newari"/></label>
      </div>
      <div className="roulette-location">
        <div className="section-kicker">OPTIONAL LOCATION FILTER</div>
        <p className="muted">Pick a point on the map or use your location. Only places within the chosen radius will be eligible.</p>
        <div className="location-fields roulette-radius"><button type="button" className="location-button" onClick={useCurrentLocation}><LocateFixed size={16}/>Use My Current Location</button><label>Radius (km)<input type="number" min="1" max="100" value={radius} onChange={event=>setRadius(event.target.value)}/></label></div>
        <LocationPickerMap position={position} onSelect={selectPosition}/>
        {position&&<button type="button" className="text-button" onClick={()=>{setLatitude('');setLongitude('');}}>Clear location filter</button>}
      </div>
      <button className="button-primary roulette-spin" onClick={spin} disabled={loading}><RefreshCw size={17} className={loading?'roulette-spinning':''}/>{loading?'Finding a place…':'Spin the Roulette'}</button>
      {notice&&<p className="map-caption">{notice}</p>}
      {error&&<p className="form-error" role="alert">{error}</p>}
    </section>
    {place&&<section className="roulette-result"><div className="section-heading"><div><span className="overline">YOUR NEXT FIND</span><h2>The guide picked this one.</h2></div></div><PlaceCard place={place}/><Link className="button-light roulette-details" to={`/places/${place.slug}`}>View full place details <MapPin size={15}/></Link></section>}
  </div>;
}
