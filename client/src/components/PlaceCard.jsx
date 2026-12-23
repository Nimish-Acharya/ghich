import {Link} from 'react-router-dom'; import {MapPin,ArrowUpRight,Star} from 'lucide-react';
import {getPlaceImageUrl} from '../services/api';
export default function PlaceCard({place}) {
 const image=getPlaceImageUrl(place.images?.[0]) || 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=900';
 const now=Date.now(),startsAt=place.sponsored?.startsAt?new Date(place.sponsored.startsAt).getTime():0,expiresAt=place.sponsored?.expiresAt?new Date(place.sponsored.expiresAt).getTime():Infinity;
 const sponsored=place.sponsored?.isSponsored&&startsAt<=now&&expiresAt>now;
 const placeType=place.type==='other'&&place.customType?place.customType:place.type;
 return <article className="place-card"><Link to={`/places/${place.slug}`} className="card-image"><img src={image} alt={place.images?.[0]?.alt||place.name}/>{sponsored&&<span className="featured-label sponsored-label"><Star size={12} fill="currentColor"/> Sponsored</span>}{!sponsored&&place.featured?.isFeatured&&<span className="featured-label"><Star size={12} fill="currentColor"/> Featured</span>}</Link><div className="place-card-body"><div className="eyebrow">{(place.cuisines||[]).slice(0,2).join(' · ')||placeType}</div><Link to={`/places/${place.slug}`}><h3>{place.name}<ArrowUpRight size={16}/></h3></Link><p className="address"><MapPin size={14}/>{place.address}</p><div className="tag-row">{(place.tags||[]).slice(0,3).map(t=><span key={t}>{t}</span>)}</div></div></article>;
}
