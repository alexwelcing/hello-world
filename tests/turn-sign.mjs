// Use the visible sign exactly as a player would. The hidden faces are
// never click targets. A failed turn expires instead of dispatching to a
// different address, tier, or ritual.
export async function face(page,selector){
  const post=page.locator('#fingerpost'),button=page.locator(selector)
  await post.waitFor({state:'visible'})
  for(let i=0;i<16;i++){
    if(await button.isVisible())return button
    await page.locator('#turnRight').tap()
  }
  throw Error('Unreachable trail '+selector)
}
export async function depart(page,id){
  const button=await face(page,'#cross[data-do="go'+id+'"]')
  await button.tap()
}
export async function road(page){
  await page.locator('#farmWalk').waitFor({state:'visible'})
  await page.locator('#turnLeft').tap()
  await page.locator('#practice').waitFor({state:'visible'})
  await page.locator('#turnLeft').tap()
  await page.locator('#countyWalk:enabled').waitFor()
}
