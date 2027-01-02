"""Build climate.json from an archived nClimDiv extraction. Pass nCLIMDIV.Rdata as argv[1] to run offline."""
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlopen
import hashlib, json, sys
import pandas as pd
import rdata

SOURCE = 'https://raw.githubusercontent.com/wjcapehart/nCLIMDIV_Water_Budget_Web/c32f81fba18ede332bf25a826fb64dc762be6020/nCLIMDIV.Rdata'
SHA = 'e79bb79e85b9784e4e22f5fd341fa6861a078b2154ee1fe0c57a5925ed5163b2'

def extract(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SHA:
        raise ValueError('nClimDiv mirror differs from verified extraction')
    a = rdata.read_rda(path)['nCLIMDIV']
    a['Date'] = pd.to_datetime(a.Date, unit='D')
    selected = a.Full_Zone_Code.isin([str(k) for k in range(1401,1410)])
    return a.loc[selected & (a.Date < '1940-01-01'), ['Full_Zone_Code','Zone_Name','Date','PCPN','TMPC','PDSI']]

def dry_spell(obs):
    # One-month rain baseline. No look-ahead from PDSI or the eventual
    # harvest. Keep the real preceding observation for each one-step test.
    med=obs.loc[:'1929'].PCPN.groupby(obs.loc[:'1929'].index.month).median()
    event=[int(r<med.loc[t.month]) for t,r in obs.PCPN.items()]
    train=len(event)-120
    states=[[],[]]
    for j in range(1,train):
        states[event[j-1]].append(event[j])
    # One pseudo-observation of each outcome to smooth each estimate.
    fit=lambda s:(1+sum(s))/(2+len(s))
    freq=fit(event[:train])
    transition=list(map(fit,states))
    scores=[0.,0.,0.]
    for j in range(train,len(event)):
        last=event[j-1]
        for k,p in enumerate([freq,last,transition[last]]):
            scores[k]+=(p-event[j])**2
    return dict(events=sum(event[train:]),frequency=round(freq,5),
                nextDry=[round(x,5) for x in transition],brier=[round(x/120,6) for x in scores])

def summarize(frame):
    results = {}
    for key, sub in frame.groupby('Full_Zone_Code', observed=True):
        rows = sub.set_index('Date').sort_index()
        assert rows.index.to_period('M').equals(pd.period_range('1895-01','1939-12',freq='M'))
        obs = rows[['PCPN','TMPC','PDSI']].astype(float)
        assert not obs.isnull().any().any() and obs.PCPN.between(0,1000).all()
        assert obs.TMPC.between(-40,50).all() and obs.PDSI.between(-20,20).all()
        ref, era = obs.loc[:'1929'], obs.loc['1930':]
        rain = ref.PCPN.groupby(ref.index.month).mean()
        indices = era.index.month
        recovery = (era.PCPN.values >= rain.loc[indices].values) & (era.PDSI <= -3)
        results[str(key)] = dict(
            name=str(sub.Zone_Name.iloc[0]), dry_test=dry_spell(obs), normal_mm=round(float(rain.sum()),2),
            avg_mm=round(float(era.PCPN.sum()/10),2),
            hot34_C=round(float(era.loc['1934-06':'1934-08'].TMPC.mean() -
                                 ref.TMPC[ref.index.month.isin([6,7,8])].mean()),2),
            deep=int((era.PDSI <= -3).sum()), wetDeep=int(recovery.sum()),
            ref=rain.round(3).tolist(), rain=era.PCPN.round(3).tolist(),
            temp=era.TMPC.round(2).tolist(), pdsi=era.PDSI.round(2).tolist())
    assert len(results)==9
    return dict(source=SOURCE, sha256=SHA, baseline='1895-1929', start='1930-01', divisions=results)

if __name__=='__main__':
    with TemporaryDirectory() as tmp:
        if len(sys.argv)>1:
            data=Path(sys.argv[1])
        else:
            data=Path(tmp)/'nCLIMDIV.Rdata'
            with urlopen(SOURCE, timeout=90) as response:
                data.write_bytes(response.read())
        report=summarize(extract(data))
    print(json.dumps(report,allow_nan=False,indent=None))
