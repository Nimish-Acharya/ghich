import {useCallback,useEffect,useRef,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {ArrowLeft,LocateFixed,MapPin,Navigation,Volume2,VolumeX} from 'lucide-react';
import api from '../services/api';
import DirectionsMap from '../components/DirectionsMap';

const drivingUrl=import.meta.env.VITE_ROUTING_URL||'https://router.project-osrm.org/route/v1/driving';
const walkingUrl=import.meta.env.VITE_WALKING_ROUTING_URL||'https://valhalla1.openstreetmap.de/route';
const transitUrl=import.meta.env.VITE_TRANSIT_ROUTING_URL||'https://api.transitous.org/api/v6/plan';
const modes=[{id:'driving',label:'Driving'},{id:'walking',label:'Walking'},{id:'transit',label:'Public transport'}];

function decodePolyline(encoded,precision=6) {
  const coordinates=[];let index=0,latitude=0,longitude=0,factor=10**precision;
  while(index<encoded.length) {
    let result=0,shift=0,byte;
    do {byte=encoded.charCodeAt(index++)-63;result|=(byte&0x1f)<<shift;shift+=5;} while(byte>=0x20&&index<encoded.length);
    latitude+=(result&1)?~(result>>1):(result>>1);
    result=0;shift=0;
    do {byte=encoded.charCodeAt(index++)-63;result|=(byte&0x1f)<<shift;shift+=5;} while(byte>=0x20&&index<encoded.length);
    longitude+=(result&1)?~(result>>1):(result>>1);
    coordinates.push([latitude/factor,longitude/factor]);
  }
  return coordinates;
}

function distanceMeters(a,b) {
  const radians=value=>value*Math.PI/180;
  const dLat=radians(b.lat-a.lat),dLon=radians(b.lng-a.lng);
  const value=Math.sin(dLat/2)**2+Math.cos(radians(a.lat))*Math.cos(radians(b.lat))*Math.sin(dLon/2)**2;
  return 6371000*2*Math.atan2(Math.sqrt(value),Math.sqrt(1-value));
}

function formatDistance(meters) {
  return meters>=1000?`${(meters/1000).toFixed(1)} km`:`${Math.round(meters)} m`;
}

function formatDuration(seconds) {
  const minutes=Math.max(1,Math.round(seconds/60));
  if(minutes<60)return `${minutes} min`;
  const hours=Math.floor(minutes/60),remaining=minutes%60;
  return remaining?`${hours} hr ${remaining} min`:`${hours} hr`;
}

function decodeValhallaGeometry(shape) {
  if(typeof shape==='string')return decodePolyline(shape,6);
  if(shape?.type==='LineString'&&Array.isArray(shape.coordinates))return shape.coordinates.map(([lng,lat])=>[lat,lng]);
  return [];
}

function drivingInstruction(step) {
  const maneuver=step.maneuver||{},name=step.name?` onto ${step.name}`:'';
  if(maneuver.instruction)return maneuver.instruction;
  if(maneuver.type==='arrive')return 'You have arrived at your destination.';
  if(maneuver.type==='depart')return `Head out${name}`;
  if(maneuver.type==='roundabout'||maneuver.type==='rotary')return `At the roundabout, take exit ${maneuver.exit||'toward your destination'}${name}`;
  if(maneuver.type==='merge')return `Merge${maneuver.modifier?` ${maneuver.modifier}`:''}${name}`;
  if(maneuver.type==='fork')return `Keep ${maneuver.modifier||'straight'}${name}`;
  if(maneuver.type==='turn'||maneuver.type==='end of road')return `Turn ${maneuver.modifier||''}${name}`.trim();
  return step.name?`Continue on ${step.name}`:'Continue straight';
}

function valhallaInstruction(maneuver) {
  const instruction=maneuver.instruction||maneuver.verbal_pre_transition_instruction||'Continue';
  return instruction.replace(/<[^>]*>/g,'').trim();
}

async function getDrivingRoute(origin,destination) {
  const response=await fetch(`${drivingUrl}/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson&steps=true`);
  if(!response.ok)throw new Error('Driving directions are temporarily unavailable.');
  const data=await response.json(),route=data.routes?.[0];
  if(!route)throw new Error('No driving route was found.');
  const steps=(route.legs||[]).flatMap(leg=>(leg.steps||[]).map(step=>({
    instruction:drivingInstruction(step),
    distance:step.distance||0,
    duration:step.duration||0,
    point:step.maneuver?.location?{lng:step.maneuver.location[0],lat:step.maneuver.location[1]}:null
  }))).filter(step=>step.instruction);
  return {geometry:route.geometry.coordinates.map(([lng,lat])=>[lat,lng]),distance:route.distance,duration:route.duration,steps};
}

async function getWalkingRoute(origin,destination) {
  const response=await fetch(walkingUrl,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      locations:[{lat:origin.lat,lon:origin.lng},{lat:destination.lat,lon:destination.lng}],
      costing:'pedestrian',
      directions_options:{units:'kilometers'},
      shape_format:'geojson'
    })
  });
  if(!response.ok)throw new Error('Walking directions are temporarily unavailable.');
  const data=await response.json(),trip=data.trip,leg=trip?.legs?.[0];
  if(!leg)throw new Error('No walking route was found.');
  const geometry=decodeValhallaGeometry(leg.shape);
  const maneuvers=leg.maneuver||leg.maneuvers||[];
  const steps=maneuvers.map(maneuver=>{
    const shapeIndex=Number.isInteger(maneuver.begin_shape_index)?maneuver.begin_shape_index:0;
    const point=geometry[shapeIndex];
    return {
      instruction:valhallaInstruction(maneuver),
      distance:(maneuver.length||0)*1000,
      duration:maneuver.time||0,
      point:point?{lat:point[0],lng:point[1]}:null
    };
  });
  return {
    geometry,
    distance:(trip.summary?.length||leg.summary?.length||0)*1000,
    duration:trip.summary?.time||leg.summary?.time||0,
    steps
  };
}

async function getTransitRoute(origin,destination) {
  const query=new URLSearchParams({
    fromPlace:`${origin.lat},${origin.lng}`,
    toPlace:`${destination.lat},${destination.lng}`
  });
  const response=await fetch(`${transitUrl}?${query}`);
  if(!response.ok)throw new Error('Public-transport directions are temporarily unavailable.');
  const data=await response.json(),itinerary=data.itineraries?.[0];
  if(!itinerary)throw new Error('No public-transport itinerary is available for this area and time.');
  const legs=itinerary.legs||[];
  const geometry=legs.flatMap(leg=>{
    const points=typeof leg.legGeometry?.points==='string'?decodePolyline(leg.legGeometry.points,6):[];
    return points;
  });
  const steps=legs.map(leg=>{
    const mode=leg.mode?.toLowerCase()||'transit';
    const route=leg.routeShortName||leg.routeLongName||'';
    const to=leg.to?.name;
    const instruction=mode==='walk'
      ?`Walk${to?` to ${to}`:''}`
      :`${mode==='bus'?'Take the bus':mode==='rail'?'Take the train':`Take ${mode}`}${route?` ${route}`:''}${to?` to ${to}`:''}`;
    return {
      instruction,
      distance:leg.distance||0,
      duration:leg.duration||0,
      point:Number.isFinite(leg.to?.lat)&&Number.isFinite(leg.to?.lon)?{lat:leg.to.lat,lng:leg.to.lon}:null
    };
  });
  return {
    geometry,
    distance:legs.reduce((total,leg)=>total+(leg.distance||0),0),
    duration:itinerary.duration||legs.reduce((total,leg)=>total+(leg.duration||0),0),
    steps,
    transfers:itinerary.transfers
  };
}

async function calculateRoute(mode,origin,destination) {
  if(mode==='walking')return getWalkingRoute(origin,destination);
  if(mode==='transit')return getTransitRoute(origin,destination);
  return getDrivingRoute(origin,destination);
}

function pointToPolylineDistance(point,geometry) {
  if(!geometry?.length)return Infinity;
  if(geometry.length===1)return distanceMeters(point,{lat:geometry[0][0],lng:geometry[0][1]});
  const radians=point.lat*Math.PI/180,scaleX=111320*Math.cos(radians),scaleY=110540;
  const px=point.lng*scaleX,py=point.lat*scaleY;
  let nearest=Infinity;
  for(let index=1;index<geometry.length;index+=1) {
    const [startLat,startLng]=geometry[index-1],[endLat,endLng]=geometry[index];
    const ax=startLng*scaleX,ay=startLat*scaleY,bx=endLng*scaleX,by=endLat*scaleY;
    const dx=bx-ax,dy=by-ay,lengthSquared=dx*dx+dy*dy;
    const ratio=lengthSquared?Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/lengthSquared)):0;
    nearest=Math.min(nearest,Math.hypot(px-(ax+ratio*dx),py-(ay+ratio*dy)));
  }
  return nearest;
}

export default function Directions() {
  const {slug}=useParams();
  const [place,setPlace]=useState(null),[destination,setDestination]=useState(null);
  const [origin,setOrigin]=useState(null),[currentLocation,setCurrentLocation]=useState(null);
  const [originQuery,setOriginQuery]=useState(''),[originLabel,setOriginLabel]=useState('Your location');
  const [editingOrigin,setEditingOrigin]=useState(false),[usingCurrentLocation,setUsingCurrentLocation]=useState(false);
  const [mode,setMode]=useState('driving'),[route,setRoute]=useState(null),[routeError,setRouteError]=useState(''),[routeLoading,setRouteLoading]=useState(false);
  const [originError,setOriginError]=useState(''),[locating,setLocating]=useState(false),[navigating,setNavigating]=useState(false),[speechEnabled,setSpeechEnabled]=useState(true),[stepIndex,setStepIndex]=useState(0);
  const [manualDestination,setManualDestination]=useState(null);
  const initialLocationRequested=useRef(false),watchId=useRef(null),lastReroute=useRef(0);

  useEffect(()=>{
    let active=true;
    setPlace(null);setDestination(null);setRoute(null);setOrigin(null);setCurrentLocation(null);
    setUsingCurrentLocation(false);setNavigating(false);setManualDestination(null);
    initialLocationRequested.current=false;
    api.get(`/places/${slug}`).then(async({data})=>{
      if(!active)return;
      const found=data.data,coordinates=found.location?.coordinates;
      setPlace(found);
      if(Array.isArray(coordinates)&&coordinates.length===2&&coordinates.every(Number.isFinite)) {
        setDestination({lat:coordinates[1],lng:coordinates[0]});
      } else {
        setManualDestination({name:found.name,address:found.address});
        try {
          const query=new URLSearchParams({format:'jsonv2',limit:'1',q:`${found.name}, ${found.address}`});
          const response=await fetch(`${import.meta.env.VITE_GEOCODING_URL||'https://nominatim.openstreetmap.org/search'}?${query}`);
          if(!response.ok)throw new Error('Place address lookup is temporarily unavailable.');
          const results=await response.json();
          if(results.length&&active)setDestination({lat:Number(results[0].lat),lng:Number(results[0].lon)});
          else if(active)setRouteError('No coordinates are saved for this place, and its name/address could not be located.');
        } catch {
          if(active)setRouteError('No coordinates are saved for this place, and its address could not be located.');
        }
      }
    }).catch(()=>{if(active)setRouteError('Unable to load place coordinates.');});
    return ()=>{active=false;};
  },[slug]);

  const useCurrentLocation=useCallback((startNavigation=false)=>{
    setOriginError('');
    if(!navigator.geolocation) {
      setOriginError('Geolocation is not supported by this browser. You can enter a starting address instead.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(position=>{
      const point={lat:position.coords.latitude,lng:position.coords.longitude};
      setOrigin(point);setCurrentLocation(point);setOriginLabel('Your location');setOriginQuery('');
      setUsingCurrentLocation(true);setEditingOrigin(false);setOriginError('');
      if(startNavigation){setNavigating(true);lastReroute.current=Date.now();}
      setLocating(false);
    },error=>{
      const message=error.code===1?'Location permission was denied. Allow location access or enter a starting address.':
        error.code===2?'Your current location is unavailable. Try again or enter a starting address.':
        'Finding your location timed out. Try again or enter a starting address.';
      setOriginError(message);setLocating(false);
    },{enableHighAccuracy:true,timeout:12000,maximumAge:10000});
  },[]);

  useEffect(()=>{
    if(destination&&!origin&&!initialLocationRequested.current) {
      initialLocationRequested.current=true;
      useCurrentLocation();
    }
  },[destination,origin,useCurrentLocation]);

  useEffect(()=>{
    if(!origin||!destination)return undefined;
    let active=true;
    setRoute(null);setRouteError('');setRouteLoading(true);setStepIndex(0);
    calculateRoute(mode,origin,destination).then(result=>{
      if(active)setRoute(result);
    }).catch(error=>{
      if(active)setRouteError(error.message||'Unable to calculate a route.');
    }).finally(()=>{if(active)setRouteLoading(false);});
    return ()=>{active=false;};
  },[origin,destination,mode]);

  useEffect(()=>{
    if(!navigating||!usingCurrentLocation||!navigator.geolocation)return undefined;
    watchId.current=navigator.geolocation.watchPosition(position=>{
      setCurrentLocation({lat:position.coords.latitude,lng:position.coords.longitude});
    },error=>{
      if(error.code===1)setOriginError('Location access was stopped. Live navigation has paused.');
      else if(error.code===2)setOriginError('Your live location is temporarily unavailable.');
    },{enableHighAccuracy:true,maximumAge:3000,timeout:15000});
    return ()=>{
      if(watchId.current!==null)navigator.geolocation.clearWatch(watchId.current);
      watchId.current=null;
    };
  },[navigating,usingCurrentLocation]);

  useEffect(()=>{
    if(!navigating||!route?.steps?.length||!currentLocation)return;
    let next=stepIndex;
    while(next<route.steps.length-1) {
      const point=route.steps[next].point;
      if(!point||distanceMeters(currentLocation,point)>35)break;
      next+=1;
    }
    if(next!==stepIndex)setStepIndex(next);
  },[currentLocation,route,navigating,stepIndex]);

  useEffect(()=>{
    if(!navigating||!usingCurrentLocation||!currentLocation||!route?.geometry?.length)return;
    if(pointToPolylineDistance(currentLocation,route.geometry)<100)return;
    const now=Date.now();
    if(now-lastReroute.current<15000)return;
    lastReroute.current=now;
    setOrigin(currentLocation);
  },[currentLocation,route,navigating,usingCurrentLocation]);

  const activeStep=route?.steps?.[stepIndex];
  useEffect(()=>{
    if(!navigating||!speechEnabled||!activeStep?.instruction||!window.speechSynthesis)return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(activeStep.instruction));
  },[activeStep,navigating,speechEnabled]);

  useEffect(()=>()=>{window.speechSynthesis?.cancel();},[]);

  async function searchOrigin(event) {
    event.preventDefault();setOriginError('');
    const query=originQuery.trim();
    if(!query)return;
    try {
      const response=await fetch(`${import.meta.env.VITE_GEOCODING_URL||'https://nominatim.openstreetmap.org/search'}?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`);
      if(!response.ok)throw new Error('Address lookup is temporarily unavailable.');
      const results=await response.json();
      if(!results.length)throw new Error('Could not find that starting location.');
      const point={lat:Number(results[0].lat),lng:Number(results[0].lon)};
      setOrigin(point);setOriginLabel(results[0].display_name);setUsingCurrentLocation(false);
      setCurrentLocation(null);setNavigating(false);setEditingOrigin(false);
    } catch(error) {
      setOriginError(error.message||'Could not find that starting location.');
    }
  }

  function selectMapOrigin(point) {
    setOrigin(point);setOriginLabel('Selected on map');setOriginQuery('');
    setUsingCurrentLocation(false);setCurrentLocation(null);setNavigating(false);setEditingOrigin(false);setOriginError('');
  }

  function startNavigation() {
    if(!origin) {
      useCurrentLocation(true);
      return;
    }
    if(!usingCurrentLocation) {
      setOriginError('For live guidance, choose “Use My Current Location” as your starting point.');
      setEditingOrigin(true);
      return;
    }
    setOriginError('');setNavigating(true);lastReroute.current=Date.now();
    if(currentLocation)setOrigin(currentLocation);
  }

  function stopNavigation() {
    setNavigating(false);
    window.speechSynthesis?.cancel();
  }

  if(!place)return <div className="loading">Loading directions…</div>;
  const mapOrigin=navigating&&usingCurrentLocation&&currentLocation?currentLocation:origin;
  const hasCoordinates=Boolean(destination);

  return <div className="directions-page">
    <Link className="back-link" to={`/places/${slug}`}><ArrowLeft size={16}/> Back to {place.name}</Link>
    <div className="directions-heading"><span className="overline">IN-APP DIRECTIONS</span><h1>Find your <em>way.</em></h1></div>
    <div className="directions-layout">
      <section className="directions-panel">
        <div className="directions-place"><MapPin size={17}/><div><strong>{place.name}</strong><span>{place.address}</span></div></div>
        <div className="route-point"><span className="route-dot start-dot"/><span>{originLabel}</span><button type="button" className="text-button" onClick={()=>setEditingOrigin(value=>!value)}>Change</button></div>
        <div className="route-point"><span className="route-dot end-dot"/><span>{place.name} · destination</span></div>
        {(editingOrigin||!origin)&&<div className="origin-controls">
          <button type="button" className="button-secondary location-button" onClick={()=>useCurrentLocation()} disabled={locating}><LocateFixed size={16}/>{locating?'Finding location…':'Use My Current Location'}</button>
          <form onSubmit={searchOrigin} className="origin-search"><label htmlFor="origin-search">Or enter a starting address</label><div><input id="origin-search" value={originQuery} onChange={event=>setOriginQuery(event.target.value)} placeholder="e.g. Kathmandu Durbar Square"/><button className="button-secondary" type="submit">Set start</button></div></form>
          <p className="map-hint">You can also select your starting point directly on the map.</p>
        </div>}
        {originError&&<p className="form-error" role="alert">{originError}</p>}
        {!hasCoordinates&&<p className="route-note">This place does not have map coordinates. A map search for its name and address is available instead.</p>}
        {hasCoordinates&&<div className="travel-modes" role="group" aria-label="Travel mode">
          <span className="section-kicker">TRAVEL MODE</span>
          <div>{modes.map(item=><button type="button" key={item.id} className={`mode-button ${mode===item.id?'active':''}`} aria-pressed={mode===item.id} onClick={()=>setMode(item.id)}>{item.label}</button>)}</div>
        </div>}
        {routeLoading&&<p className="route-note" role="status">Calculating {mode==='transit'?'public-transport':mode} directions…</p>}
        {routeError&&<p className="route-note" role="status">{routeError}</p>}
        {route&&<div className="route-summary"><div><span className="route-time">{formatDuration(route.duration)}</span><span>{mode==='transit'&&Number.isFinite(route.transfers)?`${route.transfers} transfers · `:''}{formatDistance(route.distance)}</span></div><span>{mode==='driving'?'Driving':mode==='walking'?'Walking':'Public transport'}</span></div>}
        {route&&<div className="navigation-actions">
          {navigating?<button type="button" className="button-primary" onClick={stopNavigation}>Stop navigation</button>:<button type="button" className="button-primary" onClick={startNavigation}><Navigation size={16}/> Start navigation</button>}
          <button type="button" className="speech-toggle" onClick={()=>setSpeechEnabled(value=>!value)} aria-label={speechEnabled?'Mute voice guidance':'Enable voice guidance'}>{speechEnabled?<Volume2 size={17}/>:<VolumeX size={17}/>}<span>{speechEnabled?'Voice on':'Voice off'}</span></button>
        </div>}
        {navigating&&activeStep&&<div className="next-instruction" aria-live="polite"><span className="section-kicker">UP NEXT</span><strong>{activeStep.instruction}</strong>{activeStep.distance>0&&<span>{formatDistance(activeStep.distance)}</span>}</div>}
        {route?.steps?.length>0&&<details className="route-steps"><summary>Route instructions ({route.steps.length})</summary><ol>{route.steps.map((step,index)=><li key={`${index}-${step.instruction}`} className={index===stepIndex&&navigating?'current-step':''}><span>{step.instruction}</span><small>{step.distance>0?formatDistance(step.distance):''}</small></li>)}</ol></details>}
        <p className="route-note">Routes and travel times are estimates. Walking, transit, and live guidance depend on provider coverage and device location access.</p>
      </section>
      <section className="directions-map-wrap" aria-label="Route map">
        <DirectionsMap origin={mapOrigin} destination={destination} manualDestination={manualDestination} route={route} onSelectOrigin={selectMapOrigin} livePosition={navigating&&usingCurrentLocation?currentLocation:null}/>
      </section>
    </div>
  </div>;
}
