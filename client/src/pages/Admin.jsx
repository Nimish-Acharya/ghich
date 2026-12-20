import {useEffect,useState} from 'react';
import {RefreshCw} from 'lucide-react';
import api from '../services/api';

export default function Admin() {
  const [places,setPlaces]=useState([]);
  const [message,setMessage]=useState('');
  const load=()=>api.get('/places?limit=60')
    .then(({data})=>{setPlaces(data.data);setMessage('');})
    .catch(()=>setMessage('Could not load places.'));
  useEffect(()=>{load();},[]);

  const archive=async id=>{
    if(!confirm('Archive this place?'))return;
    try { await api.delete(`/places/${id}`);await load(); }
    catch(err) { setMessage(err.response?.data?.message||'Could not archive place.'); }
  };
  const toggleSponsored=async place=>{
    try {
      const {data}=await api.patch(`/places/${place._id}/sponsored`,{isSponsored:!place.sponsored?.isSponsored});
      setPlaces(current=>current.map(item=>item._id===place._id?data.data:item));
      setMessage(data.data.sponsored.isSponsored?'Place marked as sponsored.':'Sponsored status removed.');
    } catch(err) { setMessage(err.response?.data?.message||'Could not update sponsored status.'); }
  };

  return <div className="page-wrap admin-wrap">
    <div className="page-heading"><span className="overline">ADMINISTRATION</span><h1>Manage the <em>guide.</em></h1><p>Manage sponsorship and archive listings. Any signed-in member can submit a place from Add a Place.</p></div>
    <div className="admin-layout admin-list-only">
      <section className="admin-list">
        <div className="admin-list-head"><h2>Current places</h2><button onClick={load}><RefreshCw size={15}/> Refresh</button></div>
        {message&&<p className="form-message" role="status">{message}</p>}
        {places.map(place=><div className="admin-place" key={place._id}>
          <div><b>{place.name}</b><small>{place.address}</small></div>
          <div className="admin-place-actions">
            <button onClick={()=>toggleSponsored(place)}>{place.sponsored?.isSponsored?'Unmark sponsored':'Mark sponsored'}</button>
            <button onClick={()=>archive(place._id)}>Archive</button>
          </div>
        </div>)}
      </section>
    </div>
  </div>;
}
