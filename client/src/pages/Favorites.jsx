import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Bookmark,Compass} from 'lucide-react';
import api from '../services/api';
import PlaceCard from '../components/PlaceCard';

export default function Favorites() {
  const [places,setPlaces]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[removingId,setRemovingId]=useState(''),[retryKey,setRetryKey]=useState(0);

  useEffect(()=>{
    let active=true;
    api.get('/favorites').then(({data})=>{
      if(active)setPlaces(data.data);
    }).catch(err=>{
      if(active)setError(err.response?.data?.message||'Could not load your saved places.');
    }).finally(()=>{
      if(active)setLoading(false);
    });
    return ()=>{active=false;};
  },[retryKey]);

  const remove=async place=>{
    setError('');setRemovingId(place._id);
    try {
      await api.delete(`/favorites/${place._id}`);
      setPlaces(current=>current.filter(item=>item._id!==place._id));
    } catch(err) {
      setError(err.response?.data?.message||`Could not remove ${place.name} from your saved places.`);
    } finally {
      setRemovingId('');
    }
  };

  return <div className="page-wrap favorites-page">
    <div className="page-heading">
      <span className="overline"><Bookmark size={14}/> YOUR PERSONAL LIST</span>
      <h1>Favourites &amp; <em>saved.</em></h1>
      <p>Places you have saved to come back to whenever you like.</p>
    </div>
    {error&&places.length>0&&<p className="form-error favorites-error" role="alert">{error}</p>}
    {loading?<div className="loading">Loading your saved places…</div>
      :error&&!places.length?<div className="empty-state"><p>{error}</p><button type="button" className="button-primary" onClick={()=>{setError('');setLoading(true);setRetryKey(key=>key+1);}}>Try again</button></div>
      :places.length?<div className="place-grid favorites-grid">
        {places.map(place=><div className="favorite-place" key={place._id}>
          <PlaceCard place={place}/>
          <button type="button" className="favorite-remove" onClick={()=>remove(place)} disabled={removingId===place._id}>
            {removingId===place._id?'Removing…':'Remove from saved'}
          </button>
        </div>)}
      </div>
      :<div className="empty-state">
        <Bookmark size={28}/>
        <h3>No saved places yet.</h3>
        <p>Save a place from its details page and it will appear here.</p>
        <Link className="button-primary" to="/explore"><Compass size={15}/> Explore places</Link>
      </div>}
  </div>;
}
