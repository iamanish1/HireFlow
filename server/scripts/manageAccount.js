import User from '../src/models/User.js';
import Candidate from '../src/models/Candidate.js';
import { email, objectId } from '../src/utils/validation.js';
import { runSeed } from './seedUsers.js';

await runSeed(async () => {
  const [command, address, id] = process.argv.slice(2);
  const accountEmail = email.parse(address);
  if (command === 'approve-recruiter') {
    const result = await User.updateOne({ email: accountEmail, role: 'recruiter', recruiterApproved: false },
      { $set: { recruiterApproved: true } });
    if (!result.modifiedCount) throw new Error('No pending recruiter account matches that email');
    console.log('Recruiter approved');
  } else if (command === 'link-application') {
    const applicationId = objectId.parse(id);
    const account = await User.findOne({ email: accountEmail, role: 'candidate' }).select('_id').lean();
    if (!account) throw new Error('Candidate account not found');
    const result = await Candidate.updateOne({ _id: applicationId, email: accountEmail,
      $or: [{ accountId: null }, { accountId: account._id }] }, {
      $set: { accountId: account._id }, $inc: { __v: 1 },
    });
    if (!result.matchedCount) throw new Error('No matching unlinked application');
    console.log('Application linked');
  } else {
    throw new Error('Expected approve-recruiter or link-application');
  }
});
