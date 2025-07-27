import TailwindTest from '@/components/test/TailwindTest';
import SetupVerification from '@/components/test/SetupVerification';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function TestUIPage() {
    return (
        <div className="container mx-auto py-8">
            <Tabs defaultValue="verification" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="verification">Setup Verification</TabsTrigger>
                    <TabsTrigger value="showcase">Component Showcase</TabsTrigger>
                </TabsList>
                <TabsContent value="verification">
                    <SetupVerification />
                </TabsContent>
                <TabsContent value="showcase">
                    <TailwindTest />
                </TabsContent>
            </Tabs>
        </div>
    );
}

export const metadata = {
    title: 'UI Test - API Subscription Manager',
    description: 'Testing Tailwind CSS and Shadcn/UI components',
};