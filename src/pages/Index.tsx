import { lifeEvents } from '@/data/lifeEvents';
import { LandingPageTest } from '@/components/LandingPageTest';
import { ChatWidget } from '@/components/ChatWidget';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { UserContext } from '@/services/AiConciergeService';
import { LoadingScreen } from '@/components/ui/LoadingScreen';

const Index = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [chatContext, setChatContext] = useState<UserContext>('general');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatOpenTrigger, setChatOpenTrigger] = useState(0);

  useEffect(() => {
    if (!loading && user) {
      navigate('/dashboard');
    }
  }, [user, loading, navigate]);

  if (loading || user) {
    return <LoadingScreen />;
  }

  const handleSelectEvent = (event: any) => {
    if (event?.id) {
      setChatContext(event.id as UserContext);
      setIsChatOpen(true);
      setChatOpenTrigger((n) => n + 1);
    }
  };

  const handleOpenChat = () => {
    setChatContext('general');
    setIsChatOpen(true);
    setChatOpenTrigger((n) => n + 1);
  };

  return (
    <div className="animate-fade-in">
      <LandingPageTest 
        events={lifeEvents} 
        onSelectEvent={handleSelectEvent} 
        onOpenChat={handleOpenChat}
      />
      <ChatWidget 
        currentContext={chatContext} 
        externalIsOpen={isChatOpen}
        openTrigger={chatOpenTrigger}
        onSelectEvent={(eventId) => {
          if (eventId) {
            setChatContext(eventId as UserContext);
          }
        }}
      />
    </div>
  );
};

export default Index;
