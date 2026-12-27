#include <QApplication>
#include <QPixmap>
#include <qfi/qfi_AI.h>
#include <qfi/qfi_ALT.h>
#include <qfi/qfi_ASI.h>
#include <qfi/qfi_HI.h>
#include <qfi/qfi_TC.h>
#include <qfi/qfi_VSI.h>
#include <qfi/qfi_EADI.h>
#include <qfi/qfi_EHSI.h>
struct C{double roll,pitch,hdg,alt,ias,vs,turn,slip,press,mach,aoa,beta,selalt,selias,selhdg,fdr,fdp,loc,gs,vfe,vne;bool stall;double crs,brg,dev,dist;int cdi;};
template<class W> void prep(W&w,int s){w.setFrameShape(QFrame::NoFrame);w.setHorizontalScrollBarPolicy(Qt::ScrollBarAlwaysOff);w.setVerticalScrollBarPolicy(Qt::ScrollBarAlwaysOff);w.setRenderHint(QPainter::Antialiasing);w.resize(s,s);w.show();qApp->processEvents();}
template<class W> void snap(W&w,const char*n,int i){w.redraw();qApp->processEvents();w.grab().save(QString("ref_%1_%2.png").arg(n).arg(i));}
int main(int c,char**v){QApplication a(c,v);
 C cs[]={
 {0,0,0,0,0,0,0,0,29.92,0,0,0,0,0,0,0,0,0,0,85,160,false,0,0,0,0,1},
 {25,10,75,3450,95,700,3,5,30.1,.145,4,-3,3600,110,90,20,6,.5,-.4,85,160,false,60,140,.6,12.3,1},
 {-50,-18,312,12780,182,-1500,-5,-10,29.2,.62,-6,8,12000,170,290,-20,-5,-.8,.7,85,160,true,250,10,-.4,87.6,2},
 };
 int i=0; for(auto&s:cs){
 {qfi_AI w;prep(w,480);w.setRoll(s.roll);w.setPitch(s.pitch);snap(w,"ai",i);}
 {qfi_ALT w;prep(w,480);w.setAltitude(s.alt);w.setPressure(s.press);snap(w,"alt",i);}
 {qfi_ASI w;prep(w,480);w.setAirspeed(s.ias);snap(w,"asi",i);}
 {qfi_HI w;prep(w,480);w.setHeading(s.hdg);snap(w,"hi",i);}
 {qfi_TC w;prep(w,480);w.setTurnRate(s.turn);w.setSlipSkid(s.slip);snap(w,"tc",i);}
 {qfi_VSI w;prep(w,480);w.setClimbRate(s.vs);snap(w,"vsi",i);}
 {qfi_EHSI w;prep(w,600);w.setHeading(s.hdg);w.setCourse(s.crs);w.setBearing(s.brg,true);w.setDeviation(s.dev,(qfi_EHSI::CDI)s.cdi);w.setDistance(s.dist,true);w.setHeadingSel(s.selhdg);snap(w,"ehsi",i);}
 {qfi_EADI w;prep(w,600);w.setFltMode(qfi_EADI::FltMode::CMD);w.setSpdMode(qfi_EADI::SpdMode::FMC_SPD);w.setLNAV(qfi_EADI::LNAV::NAV_ARM);w.setVNAV(qfi_EADI::VNAV::ALT_SEL);
  w.setRoll(s.roll);w.setPitch(s.pitch);w.setFPM(s.aoa,s.beta,true);w.setSlipSkid(s.slip/15);w.setTurnRate(s.turn/6);w.setDots(s.loc,s.gs,true,true);w.setFD(s.fdr,s.fdp,true);w.setStall(s.stall);
  w.setAltitude(s.alt);w.setPressure(s.press,qfi_EADI::PressureMode::IN);w.setAltitudeSel(s.selalt);w.setAirspeed(s.ias);w.setMachNo(s.mach);w.setAirspeedSel(s.selias);w.setVfe(s.vfe);w.setVne(s.vne);w.setHeading(s.hdg);w.setHeadingSel(s.selhdg);w.setClimbRate(s.vs/1000);snap(w,"eadi",i);}
 i++;}
}
