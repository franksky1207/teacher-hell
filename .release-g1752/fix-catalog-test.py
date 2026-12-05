from pathlib import Path
p=Path('test/story-preview-catalog-playback.test.js')
s=p.read_text()
old='   assert.equal(preview.resultPages.length,8);'
new='''   const isG=item.type==='G';
   assert.equal(preview.resultPages.length,isG?4:8);
   if(isG)assert.equal(preview.detail.matrix,null);
   else assert.equal(Object.values(preview.detail.matrix).flat().length,32);'''
assert s.count(old)==1
p.write_text(s.replace(old,new))
