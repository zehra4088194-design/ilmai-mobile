import { allowOnlinePlay, chooseVerifiedOption, parseOnlinePlayCatalog, type OnlinePlayPlan } from '../src/utils/onlinePlayCatalog';
import { onlinePlanFeatures, parseOnlinePlanFeed } from '../src/utils/onlinePlanFeed';
import type { PurchasesPackage, SubscriptionOption } from 'react-native-purchases';
import type { UserFeature } from '../src/types/api';

const plan:OnlinePlayPlan={id:'student-pro-monthly',packageIdentifier:'pro_monthly',productIdentifier:'online_student_pro:monthly',displayName:'Pro',tier:'PRO',cycle:'monthly',credits:12000,priceMinor:299,currency:'USD',prices:[{priceMinor:299,currency:'USD'}]};
const pkg=(patch:Partial<SubscriptionOption>={},price=2990000,identifier=plan.productIdentifier)=>({
  identifier:'pro_monthly',product:{identifier,subscriptionOptions:[{id:'monthly',storeProductId:plan.productIdentifier,isBasePlan:true,isPrepaid:false,billingPeriod:{iso8601:'P1M'},pricingPhases:[{}],fullPricePhase:{price:{formatted:'$2.99',currencyCode:'USD',amountMicros:price}},...patch}]}
}) as unknown as PurchasesPackage;
describe('Online Play checkout safety',()=>{
  it('rejects debug, iOS, test store, missing keys and direct APK modes',()=>{
    const valid={debug:false,platform:'android',expoGo:false,key:'goog_OnlineExample',mode:'play'};
    expect(allowOnlinePlay(valid)).toBe(true);
    for(const patch of [{debug:true},{platform:'ios'},{expoGo:true},{key:'test_key'},{key:''},{mode:'direct'}])expect(allowOnlinePlay({...valid,...patch})).toBe(false);
  });
  it('fails closed for Study or duplicate packages, wrong offering, or disabled catalog',()=>{
    expect(parseOnlinePlayCatalog({available:false,offeringId:'online_play',plans:[plan]}).plans).toEqual([]);
    expect(()=>parseOnlinePlayCatalog({available:true,offeringId:'study_play',plans:[plan]})).toThrow();
    expect(()=>parseOnlinePlayCatalog({available:true,offeringId:'online_play',plans:[{...plan,productIdentifier:'study_student_pro:monthly'}]})).toThrow();
    expect(()=>parseOnlinePlayCatalog({available:true,offeringId:'online_play',plans:[plan,plan]})).toThrow();
    expect(parseOnlinePlayCatalog({available:true,offeringId:'online_play',plans:[plan]}).plans).toEqual([plan]);
  });
  it('accepts exact approved localized base plan price only',()=>{
    expect(chooseVerifiedOption(plan,[pkg()])).not.toBeNull();
    expect(chooseVerifiedOption(plan,[pkg({},3490000)])).toBeNull();
    expect(chooseVerifiedOption({...plan,prices:[{priceMinor:349,currency:'USD'}],priceMinor:349},[pkg({},3490000)])).not.toBeNull();
    expect(chooseVerifiedOption(plan,[pkg({isBasePlan:false})])).toBeNull();
    expect(chooseVerifiedOption(plan,[pkg({isPrepaid:true})])).toBeNull();
    expect(chooseVerifiedOption(plan,[pkg({id:'annual'})])).toBeNull();
    expect(chooseVerifiedOption(plan,[pkg({},2990000,'study_student_pro:monthly')])).toBeNull();
    expect(chooseVerifiedOption(plan,[pkg(),pkg()])).toBeNull();
  });
});
const free={id:'student-free',name:'Free',family:'student',tier:'FREE',cycle:'none',creditsPerPeriod:0,periodDays:30,showOnOnline:true,features:['University Hub'],sortOrder:0,prices:[]};
describe('Online plan parity',()=>{
  it('uses dynamic admin grants and cycle pricing; excludes Study features and plans',()=>{
    const feed=parseOnlinePlanFeed({signupCredits:731,dailyFreeCreditTarget:123,plans:[free,{...free,id:'parent-free',family:'parent'},{...free,id:'student-pro-monthly',name:'Pro',tier:'PRO',cycle:'monthly',creditsPerPeriod:12000,prices:[{currency:'USD',amount:3.49,provider:'paddle'}]}]});
    expect(feed.signupCredits).toBe(731);expect(feed.dailyFreeCreditTarget).toBe(123);
    expect(feed.plans.map(p=>p.id)).toEqual(['student-free','student-pro-monthly']);
    expect(feed.plans[0].display_features).toEqual([]);
    expect(feed.plans[1].price_amount).toBe(3.49);
    expect(parseOnlinePlanFeed({plans:[free],signupCredits:null,dailyFreeCreditTarget:-1}).dailyFreeCreditTarget).toBeNull();
  });
  it('shows only actual available flags, by tier, hiding disabled features',()=>{
    const f=(key:string,state:UserFeature['state'],min_plan:UserFeature['min_plan'])=>({key,state,min_plan,label:key,description:'',icon:'',sort_order:0});
    const flags=[f('quiz','active','free'),f('video_generation','locked_plan','pro'),f('voice_input','hidden','free'),f('image_generation','coming_soon','free')];
    expect(onlinePlanFeatures(flags,'FREE').map(p=>p.key)).toEqual(['quiz']);
    expect(onlinePlanFeatures(flags,'PRO').map(p=>p.key)).toEqual(['quiz','video_generation']);
  });
});
