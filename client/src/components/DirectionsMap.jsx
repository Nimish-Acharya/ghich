import {MapContainer,Marker,Polyline,Popup,TileLayer,useMap,useMapEvents} from 'react-leaflet';
import {useEffect} from 'react';

function MapPicker({onSelectOrigin}) {
  useMapEvents({click:event=>onSelectOrigin?.({lat:event.latlng.lat,lng:event.latlng.lng})});
  return null;
}

function FitRoute({origin,destination,route,livePosition}) {
  const map=useMap();
  useEffect(()=>{
    if(livePosition) {
      map.panTo([livePosition.lat,livePosition.lng]);
      return;
    }
    const points=route?.geometry?.length?route.geometry:[origin,destination].filter(Boolean).map(point=>[point.lat,point.lng]);
    if(points.length>1)map.fitBounds(points,{padding:[40,40],maxZoom:15});
    else if(points.length===1)map.setView(points[0],14);
  },[map,origin?.lat,origin?.lng,destination?.lat,destination?.lng,route,livePosition?.lat,livePosition?.lng]);
  return null;
}

export default function DirectionsMap({origin,destination,manualDestination,placeName,placeAddress,route,onSelectOrigin,livePosition}) {
  const center=destination?[destination.lat,destination.lng]:origin?[origin.lat,origin.lng]:[27.673,85.324];
  const resolvedName=placeName||manualDestination?.name;
  const resolvedAddress=placeAddress||manualDestination?.address;
  return <MapContainer center={center} zoom={13} scrollWheelZoom className="map directions-map">
    <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
    <MapPicker onSelectOrigin={onSelectOrigin}/>
    <FitRoute origin={origin} destination={destination} route={route} livePosition={livePosition}/>
    {origin&&<Marker position={[origin.lat,origin.lng]}><Popup>Your starting point</Popup></Marker>}
    {destination&&<Marker position={[destination.lat,destination.lng]}><Popup><b>{resolvedName}</b><br/>{resolvedAddress}</Popup></Marker>}
    {route?.geometry?.length>1&&<Polyline positions={route.geometry} pathOptions={{color:'#c66b45',weight:5,opacity:.85}}/>}
  </MapContainer>;
}
