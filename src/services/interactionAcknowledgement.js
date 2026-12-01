// Acknowledge enrollment clicks before audit/config reads and permission fetches.
// Modal-opening actions must retain their initial response for showModal.
export async function acknowledgeEnrollment(i){
 if(i.deferred||i.replied||!i.isMessageComponent?.())return;
 const [kind,,action]=String(i.customId||'').split(':');
 if(['s5p','r5p','fh1'].includes(kind)||(kind==='f5'&&['open','notifications'].includes(action)))await i.deferReply({flags:64});
 else if(kind==='nc1'||kind==='f5'&&!['new','createteams','noticefield','noticeimage'].includes(action))await i.deferUpdate();
}
