import {MapContainer,TileLayer,Marker,useMapEvents,useMap} from 'react-leaflet';
import {useEffect} from 'react';

function MapClick({onSelect}) {
  useMapEvents({click:event=>onSelect([event.latlng.lat,event.latlng.lng])});
  return null;
}

function MapCenter({position}) {
  const map=useMap();
  useEffect(()=>{if(position)map.setView(position,Math.max(map.getZoom(),14));},[map,position?.[0],position?.[1]]);
  return null;
}

export default function LocationPickerMap({position,onSelect}) {
  const center=position||[27.673,85.324];
  const handleDragEnd=event=>{
    const point=event.target.getLatLng();
    onSelect([point.lat,point.lng]);
  };
  return <MapContainer center={center} zoom={position?14:13} scrollWheelZoom className="map location-picker-map">
    <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
    <MapClick onSelect={onSelect}/>
    <MapCenter position={position}/>
    {position&&<Marker position={position} draggable eventHandlers={{dragend:handleDragEnd}}/>}
  </MapContainer>;
}
