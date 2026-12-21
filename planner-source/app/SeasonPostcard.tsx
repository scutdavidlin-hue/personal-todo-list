import {seasonPostcard} from './month-notes.mjs';

/* Small, original two-tone illustrations; no image requests and no private inputs. */
function SeasonSketch({scene}:{scene:string}){
 return <svg className={'season-sketch season-'+scene} viewBox="0 0 180 65" aria-hidden="true" focusable="false">
  {scene==='snow'?<>
   <circle cx="138" cy="21" r="11" fill="#f1d396"/>
   <path d="M4 60c21-14 38-19 53-40C73 39 81 36 93 29c15 13 33 20 83 31Z" fill="#9eb2a9"/>
   <path d="m38 37 19-17 19 17-13-4-5 5-6-6-5 5Z" fill="#fdf9ed"/>
   <path d="M0 59c34 3 63-3 93-9 31-6 51 2 87 7v8H0Z" fill="#f7f7ec"/>
   <g stroke="#466456" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none"><path d="M110 56V31m-8 12 8-10 8 10m-10 1-9 9h21l-8-8m19 12V41m-7 9 7-8 7 8"/><path d="m23 15 5 5m-5 0 5-5m56-6 5 5m-5 0 5-5" stroke="#648379"/></g>
  </>:scene==='bowl'?<>
   <circle cx="139" cy="20" r="12" fill="#f3d598"/>
   <path d="M8 53c32-6 47-3 74 0 34 4 63-3 90-3" fill="none" stroke="#c2a478" strokeWidth="1.5"/>
   <path d="M53 38c3 14 14 21 36 21s35-7 38-21Z" fill="#b97452"/>
   <path d="M66 53c8 4 37 4 46 0" fill="none" stroke="#f3d0a1" strokeWidth="1.5"/>
   <ellipse cx="90" cy="39" rx="37" ry="9" fill="#8d553e"/>
   <ellipse cx="90" cy="39" rx="33" ry="6.5" fill="#f2c88e"/>
   <g fill="#fff8e5"><circle cx="75" cy="37" r="6"/><circle cx="91" cy="39" r="7"/><circle cx="105" cy="36" r="6"/></g>
   <path d="M83 23c-8-5 7-7 1-12m17 13c-7-5 8-7 3-12" fill="none" stroke="#9d6a4d" strokeWidth="1.6" strokeLinecap="round"/>
  </>:<>
   <circle cx="133" cy="19" r="11" fill="#efd398"/>
   <path d="M1 59c24-2 43-22 62-28 18 2 35 24 56 19 17-4 34-9 60-4v19H1Z" fill="var(--season-land)"/>
   <path d="M0 58c39 8 66-5 101-7 28-2 55 10 79 7v7H0Z" fill="#f5ebd7"/>
   <g stroke="#587061" strokeWidth="1.4" strokeLinecap="round" fill="none"><path d="M35 56c4-17 9-26 20-35m-14 18c3-3 6-5 12-4m-8-3c-2-5-5-8-10-9m122 32c-1-9 1-17 8-23m-6 10-6-5"/><path d="M23 17q8-6 15-1m44-2q10-5 19 0" stroke="#879382"/></g>
  </>}
 </svg>;
}
export default function SeasonPostcard({term}:{term:string}){
 const {scene,fact}=seasonPostcard(term);
 return <div className={'season-postcard postcard-'+scene}>
  <SeasonSketch scene={scene}/>
  <p className="season-fact">{fact}</p>
 </div>;
}
