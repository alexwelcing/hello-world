// Ground use is independent of district pigments. The native catalogue
// exporter uses these same three unsigned multipliers on signed cells.
export const steads=Object.freeze([
  'Orchard packing house','Washhouse','Wheelwright shop','Hay barn','Farm kitchen','Survey office'
])
export function stead(i,j){
  let n=Math.imul(i,2654435761)^Math.imul(j,2246822519)^0x68495031
  n=Math.imul(n^(n>>>16),0x7feb352d)
  return ((n^(n>>>15))>>>0)%6
}
