import {useEffect,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {MapPin,ArrowLeft,ExternalLink,Bookmark,BookmarkCheck,Navigation,Pencil} from 'lucide-react';
import api,{getPlaceImageUrl} from '../services/api';
import {useAuth} from '../context/AuthContext';

export default function PlaceDetails() {
  const {slug}=useParams();
  const [place,setPlace]=useState(null),[error,setError]=useState(''),[saved,setSaved]=useState(false);
  const [saveError,setSaveError]=useState(''),[saving,setSaving]=useState(false);
  const {user}=useAuth();

  useEffect(()=>{
    let active=true;
    setPlace(null);setError('');setSaved(false);setSaveError('');
    api.get(`/places/${slug}`).then(({data})=>{
      if(active)setPlace(data.data);
    }).catch(()=>{
      if(active)setError('This place could not be found.');
    });
    return ()=>{active=false;};
  },[slug]);

  useEffect(()=>{
    if(!user||!place) {
      setSaved(false);
      return undefined;
    }
    let active=true;
    api.get('/favorites').then(({data})=>{
      if(active)setSaved(data.data.some(item=>item._id===place._id));
    }).catch(err=>{
      if(active)setSaveError(err.response?.data?.message||'Could not check whether this place is saved.');
    });
    return ()=>{active=false;};
  },[user,place?._id]);

  const toggle=async()=>{
    if(!user) {
      location.href='/login';
      return;
    }
    setSaving(true);setSaveError('');
    try {
      if(saved)await api.delete(`/favorites/${place._id}`);
      else await api.post(`/favorites/${place._id}`);
      setSaved(!saved);
    } catch(err) {
      setSaveError(err.response?.data?.message||'Could not update your saved places.');
    } finally {
      setSaving(false);
    }
  };

  if(error)return <div className="empty-state">{error}<Link to="/explore">Back to explore</Link></div>;
  if(!place)return <div className="loading">Loading place…</div>;

  return <div className="detail-wrap">
    <Link to="/explore" className="back-link"><ArrowLeft size={16}/> Back to explore</Link>
    <div className="detail-hero">
      <img src={getPlaceImageUrl(place.images?.[0])||'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200'} alt={place.images?.[0]?.alt||place.name}/>
      <div className="detail-title">
        <span className="overline">{place.cuisines?.join(' · ')||(place.type==='other'&&place.customType?place.customType:place.type)}</span>
        <h1>{place.name}</h1>
        <p><MapPin size={16}/>{place.address}</p>
      </div>
    </div>
    <div className="detail-columns">
      <article className="detail-main">
        <section className="detail-section">
          <div className="section-kicker">ABOUT THIS PLACE</div>
          <h2>A little more context.</h2>
          <p className="description">{place.description||'More details about this place will be added soon.'}</p>
          <div className="tag-row">{place.tags?.map(tag=><span key={tag}>{tag}</span>)}</div>
        </section>
        <section className="detail-section">
          <div className="section-kicker">FROM PEOPLE WHO KNOW FOOD</div>
          <h2>Creator recommendations</h2>
          <p className="muted">Independent creator content, with a short editorial summary from MithoMasino. Follow the original link for their full review.</p>
          {place.creatorReviews?.length?place.creatorReviews.map(review=><div className="review-item" key={review._id}>
            <div className="creator-avatar">{review.creatorId?.name?.[0]||'C'}</div>
            <div className="review-content">
              <div className="review-meta">{review.creatorId?.name} · {review.platform}</div>
              <h3>{review.title}</h3>
              <p>{review.summary}</p>
              {review.mentionedDishes?.length>0&&<div className="tag-row">{review.mentionedDishes.map(dish=><span key={dish}>{dish}</span>)}</div>}
              <a href={review.originalUrl} target="_blank" rel="noreferrer">Watch original review <ExternalLink size={13}/></a>
            </div>
          </div>):<div className="subtle-empty">No creator recommendations have been added yet.</div>}
        </section>
      </article>
      <aside className="detail-aside">
        <button className="save-button" onClick={toggle} disabled={saving}>
          {saved?<BookmarkCheck size={17}/>:<Bookmark size={17}/>} {saving?'Saving…':saved?'Saved':'Save place'}
        </button>
        {saveError&&<p className="form-error" role="alert">{saveError}</p>}
        <div className="aside-card">
          <div className="section-kicker">FIND IT</div>
          <p><MapPin size={16}/>{place.address}</p>
          <Link className="directions-link" to={`/places/${place.slug}/directions`}><Navigation size={14}/> Get directions</Link>
          {user&&<Link className="directions-link" to={`/places/${place.slug}/edit`}><Pencil size={14}/> Edit place</Link>}
          {place.contactInformation?.website&&<a href={place.contactInformation.website} target="_blank" rel="noreferrer">Website <ExternalLink size={13}/></a>}
        </div>
      </aside>
    </div>
  </div>;
}
