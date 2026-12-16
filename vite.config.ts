import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
const updated = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());
export default defineConfig({base:'./',define:{__LAST_UPDATE__:JSON.stringify(updated)},plugins:[react()],resolve:{alias:{'@':fileURLToPath(new URL('.',import.meta.url))}},build:{outDir:'docs',emptyOutDir:true,sourcemap:false},server:{port:5182,strictPort:true}});
