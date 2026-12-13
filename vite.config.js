import {defineConfig} from 'vite'
export default defineConfig({
 build:{
   // The download can open under file://, where dynamic module fetches are blocked.
   rolldownOptions:{output:{codeSplitting:false}},
   target:['es2022','chrome109','safari16'],
 },
})
