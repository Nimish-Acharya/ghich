import axios from 'axios';
const api=axios.create({baseURL:import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'});
api.interceptors.request.use(config=>{const token=localStorage.getItem('mm_token');if(token)config.headers.Authorization=`Bearer ${token}`;return config;});
export const getPlaceImageUrl=image=>image?.imageId?api.getUri({url:`/images/${image.imageId}`}):image?.url;
export default api;
