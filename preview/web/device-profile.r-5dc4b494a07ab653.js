/** Shared player profile (also the future download selector).
 * Inputs are navigator capabilities, never viewport, zoom or direction. */
const PROFILES=Object.freeze({
 phone:Object.freeze({kind:'phone',interface:'phone',direction:'portrait',background:'mobile',aspect:[9,16]}),
 tablet:Object.freeze({kind:'tablet',interface:'desktop',direction:'landscape',background:'desktop',aspect:[16,9]}),
 computer:Object.freeze({kind:'computer',interface:'desktop',direction:null,background:'desktop',aspect:[16,9]}),
});
for(const p of Object.values(PROFILES))Object.freeze(p.aspect);

export function classifyGameDevice({userAgent='',platform='',maxTouchPoints=0,userAgentData}={}){
 const hints=userAgentData??{},ua=String(userAgent),nativePlatform=hints.platform||platform;
 if(/iPad|PlayBook|Silk|\bTablet\b/i.test(ua))return PROFILES.tablet;
 if(/iPhone|iPod|Windows Phone|IEMobile/i.test(ua))return PROFILES.phone;
 // Desktop-mode iPad Safari reports Macintosh/MacIntel and multi-touch.
 // Windows touch and desktop Chromium on Mac don't match this identity.
 if(maxTouchPoints>1&&/^(MacIntel|macOS|iPad)$/i.test(nativePlatform)&&/Macintosh.*AppleWebKit/i.test(ua)&&
    /Safari\//i.test(ua)&&!/Chrome|Chromium|Edg|OPR|Firefox/i.test(ua))
  return PROFILES.tablet;
 if(/Android/i.test(ua)||/^Android$/i.test(nativePlatform))
  return (typeof hints.mobile==='boolean'?hints.mobile:/\bMobile\b/i.test(ua))?PROFILES.phone:PROFILES.tablet;
 if(hints.mobile===true&&!/Win32|Windows|MacIntel|macOS/i.test(nativePlatform))return PROFILES.phone;
 return PROFILES.computer;
}

export function gameDirection({screenType,legacyAngle,viewportLandscape}={}){
 if(/^(portrait|landscape)-(primary|secondary)$/.test(screenType??''))return screenType.split('-')[0];
 if(Number.isFinite(legacyAngle)&&[0,90,180,270].includes(Math.abs(legacyAngle)))
  return Math.abs(legacyAngle)%180===0?'portrait':'landscape';
 return viewportLandscape?'landscape':'portrait';
}
export const allowedGameDirection=(profile,current)=>!profile.direction||profile.direction===current;
